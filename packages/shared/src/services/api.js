import { createClient } from '@supabase/supabase-js';
import { isSupabaseConfigured, requireSupabase, supabase } from '../lib/supabase.js';

const ORDER_WITH_DETAILS =
  '*, order_items(*), order_status_history(*)';
const ADMIN_ORDER_WITH_DETAILS =
  '*, table_sessions!inner(payment_status,total_amount,paid_amount), order_items(*), order_status_history(*)';
const SESSION_WITH_DETAILS =
  '*, orders(*, order_items(*), order_status_history(*)), payments(*)';

function unwrap({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

function clientWithSessionToken(token) {
  if (!token || !isSupabaseConfigured) return requireSupabase();
  return createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { 'x-table-session': token } },
    }
  );
}

async function getCatalog(includeUnavailable = false) {
  const db = requireSupabase();
  const categoryQuery = db.from('categories').select('*').order('display_order').order('name');
  const productQuery = db.from('products').select('*').order('display_order').order('name');
  if (!includeUnavailable) {
    categoryQuery.eq('is_active', true);
    productQuery.eq('is_available', true);
  }
  const [categories, products] = await Promise.all([
    unwrap(await categoryQuery),
    unwrap(await productQuery),
  ]);
  const catalogProducts = products
    .filter((product) => categories.some((category) => category.id === product.category_id))
    .map((product) => ({ ...product, variants: product.variants || [] }));
  return { categories, products: catalogProducts };
}

async function fetchOrders(query) {
  return unwrap(await query.order('created_at', { ascending: false })).map(normalizeOrder);
}

function normalizeOrder(order) {
  const { order_items = [], order_status_history = [], ...rest } = order;
  return {
    ...rest,
    items: order_items,
    status_history: order_status_history,
  };
}

function normalizeSession(session) {
  if (!session) return null;
  return {
    ...session,
    orders: (session.orders || []).map(normalizeOrder),
    payments: session.payments || [],
  };
}

function attachSessionAmounts(orders) {
  return orders.map((order) => {
    const { table_sessions: session, ...rest } = order;
    return {
      ...rest,
      payment_status: session?.payment_status,
      session_total: session?.total_amount,
      session_paid: session?.paid_amount,
    };
  });
}

async function ensureStaff() {
  const db = requireSupabase();
  const { data: userResult, error: userError } = await db.auth.getUser();
  if (userError) throw new Error(userError.message);
  if (!userResult.user) throw new Error('Staff authentication required');
  const profile = unwrap(
    await db
      .from('profiles')
      .select('*')
      .eq('id', userResult.user.id)
      .maybeSingle()
  );
  if (!profile || !profile.is_active || !['admin', 'staff'].includes(profile.role)) {
    await db.auth.signOut();
    throw new Error('This account is not an active café staff account.');
  }
  return { ...profile, staff_name: profile.full_name };
}

async function rpc(name, params) {
  return unwrap(await requireSupabase().rpc(name, params));
}

async function getSessionById(db, id) {
  if (!id) return null;
  return unwrap(
    await db.from('table_sessions').select(SESSION_WITH_DETAILS).eq('id', id).maybeSingle()
  );
}

function makeSlug(name, suffix = crypto.randomUUID().slice(0, 4)) {
  const slug = String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug}-${suffix}`;
}

function localDateStartIso(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day).toISOString();
}

function localDateEndExclusiveIso(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day + 1).toISOString();
}

export const api = {
  getOutlet: async () => {
    const data = unwrap(
      await requireSupabase().from('outlet_settings').select('*').eq('id', 1).single()
    );
    return data;
  },
  getCatalog: () => getCatalog(false),
  getTables: async () => {
    const tables = unwrap(
      await requireSupabase()
        .from('restaurant_tables')
        .select('id, table_number, label, capacity, status, active_session_id')
        .order('table_number')
    );
    return tables.map(({ active_session_id, ...table }) => ({
        ...table,
        has_active_session: Boolean(active_session_id),
      }));
  },
  joinTableSession: async (tableNumber) => rpc('join_table_session', { p_table_number: tableNumber }),
  getCurrentSession: async (tableNumber, sessionToken, orderType = 'at_outlet') => {
    const db = clientWithSessionToken(sessionToken);
    let session = null;
    if (sessionToken) {
      session = unwrap(
        await db
          .from('table_sessions')
          .select(SESSION_WITH_DETAILS)
          .eq('session_token', sessionToken)
          .eq('order_type', orderType)
          .neq('status', 'Closed')
          .maybeSingle()
      );
    }
    if (!session && orderType !== 'local_delivery' && tableNumber) {
      const table = unwrap(
        await requireSupabase()
          .from('restaurant_tables')
          .select('active_session_id')
          .eq('table_number', tableNumber)
          .maybeSingle()
      );
      if (table?.active_session_id && sessionToken) {
        session = unwrap(
          await db
            .from('table_sessions')
            .select(SESSION_WITH_DETAILS)
            .eq('id', table.active_session_id)
            .eq('session_token', sessionToken)
            .maybeSingle()
        );
      }
    }
    return { session: normalizeSession(session) };
  },
  getSessionHistory: async (_tableNumber, tokens = []) => {
    if (!tokens.length) return { sessions: [] };
    const data = (
      await Promise.all(
        tokens.map((token) =>
          clientWithSessionToken(token)
            .from('table_sessions')
            .select(SESSION_WITH_DETAILS)
            .eq('session_token', token)
            .order('started_at', { ascending: false })
            .limit(25)
            .then(unwrap)
        )
      )
    )
      .flat()
      .sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))
      .slice(0, 25);
    return { sessions: data.map(normalizeSession) };
  },
  placeOrder: async (payload) => {
    const outlet = await api.getOutlet();
    const params = {
      p_session_token: payload.session_token || '',
      p_items: payload.items,
      p_notes: payload.notes || '',
      p_tax_rate: outlet.tax_rate,
      p_customer_name: payload.customer_name || '',
      p_customer_phone: payload.customer_phone || '',
      p_delivery_address: payload.delivery_address || '',
    };
    const result =
      payload.order_type === 'local_delivery'
        ? await rpc('place_delivery_order', params)
        : await rpc('place_table_order_with_contact', {
            ...params,
            p_table_number: Number(payload.table_number),
          });
    const sessionToken = result.session_token || payload.session_token;
    const session = sessionToken
      ? (await api.getCurrentSession(payload.table_number, sessionToken, payload.order_type)).session
      : null;
    return {
      order: { id: result.order_id, order_number: result.order_number },
      session,
    };
  },

  loginAdmin: async (email, password) => {
    const db = requireSupabase();
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    try {
      const staff = await ensureStaff();
      return {
        token: data.session.access_token,
        staff_name: staff.staff_name,
        role: staff.role,
      };
    } catch (error) {
      await db.auth.signOut();
      throw error;
    }
  },
  logoutAdmin: async () => unwrap(await requireSupabase().auth.signOut()),
  verifyAdmin: ensureStaff,

  getAdminOverview: async () => {
    await ensureStaff();
    const db = requireSupabase();
    const [tables, orders] = await Promise.all([
      unwrap(await db.from('restaurant_tables').select('*').order('table_number')),
      fetchOrders(
        db
          .from('orders')
            .select(ADMIN_ORDER_WITH_DETAILS)
          .limit(150)
      ),
    ]);
    const activeOrders = orders.filter((order) => ['Pending', 'Confirmed'].includes(order.status));
    const today = new Date().toISOString().slice(0, 10);
    const todaysOrders = orders.filter(
      (order) => order.created_at?.slice(0, 10) === today && order.status !== 'Cancelled'
    );
    const hourly = new Map();
    for (const order of todaysOrders) {
      const hour = `${order.created_at.slice(11, 13)}:00`;
      const row = hourly.get(hour) || { hour, sales: 0, orders: 0 };
      row.sales += Number(order.total_amount || 0);
      row.orders += 1;
      hourly.set(hour, row);
    }
    const detailedOrders = attachSessionAmounts(orders);
    return {
      stats: {
        total_tables: tables.length,
        available_tables: tables.filter((table) => table.status === 'Available').length,
        occupied_tables: tables.filter((table) => table.status !== 'Available').length,
        active_orders: activeOrders.length,
        pending_orders: activeOrders.filter((order) => order.status === 'Pending').length,
        today_sales: todaysOrders.reduce((sum, order) => sum + Number(order.total_amount || 0), 0),
        today_order_count: todaysOrders.length,
      },
      tables,
      pending_orders: attachSessionAmounts(activeOrders.filter((order) => order.status === 'Pending')),
      recent_orders: detailedOrders.slice(0, 8),
      hourly_activity: [...hourly.values()].sort((a, b) => a.hour.localeCompare(b.hour)),
    };
  },
  getAdminTables: async () => {
    await ensureStaff();
    const tables = unwrap(
      await requireSupabase().from('restaurant_tables').select('*').order('table_number')
    );
    return Promise.all(
      tables.map(async (table) => {
        const session = normalizeSession(
          await getSessionById(requireSupabase(), table.active_session_id)
        );
        const itemCount = (session?.orders || [])
          .filter((order) => order.status !== 'Cancelled')
          .flatMap((order) => order.items || [])
          .reduce((sum, item) => sum + Number(item.quantity || 0), 0);
        return { ...table, session, item_count: itemCount };
      })
    );
  },
  getAdminTableDetail: async (tableNumber) => {
    await ensureStaff();
    const db = requireSupabase();
    const table = unwrap(
      await db
        .from('restaurant_tables')
        .select('*')
        .eq('table_number', tableNumber)
        .maybeSingle()
    );
    if (!table) throw new Error('Table not found');
    const [session, pastSessions] = await Promise.all([
      getSessionById(db, table.active_session_id).then(normalizeSession),
      db
          .from('table_sessions')
          .select(SESSION_WITH_DETAILS)
          .eq('table_number', tableNumber)
          .eq('status', 'Closed')
          .order('started_at', { ascending: false })
          .limit(10)
          .then((result) => unwrap(result).map(normalizeSession)),
    ]);
    return { table, session, past_sessions: pastSessions };
  },
  updateTableStatus: async (tableNumber, status) => {
    await ensureStaff();
    return unwrap(
      await requireSupabase()
        .from('restaurant_tables')
        .update({ status })
        .eq('table_number', tableNumber)
        .select()
        .single()
    );
  },
  addAdminTableOrder: async (tableNumber, payload) => {
    await ensureStaff();
    const outlet = await api.getOutlet();
    return rpc('admin_place_table_order', {
      p_table_number: Number(tableNumber),
      p_items: payload.items,
      p_notes: payload.notes || '',
      p_tax_rate: outlet.tax_rate,
    });
  },
  getAdminOrders: async (filters = {}) => {
    await ensureStaff();
    const db = requireSupabase();
    let query = db
      .from('orders')
      .select(ADMIN_ORDER_WITH_DETAILS);
    if (filters.scope === 'active') query = query.in('status', ['Pending', 'Confirmed']);
    if (filters.scope === 'history') {
      query = query.eq('table_sessions.status', 'Closed');
      if (filters.status && filters.status !== 'All') query = query.eq('status', filters.status);
    }
    if (filters.status && filters.status !== 'All') query = query.eq('status', filters.status);
    if (filters.order_type && filters.order_type !== 'All') query = query.eq('order_type', filters.order_type);
    if (filters.table_number && filters.table_number !== 'All') {
      query = query.eq('table_number', Number(filters.table_number));
    }
    if (filters.payment_status && filters.payment_status !== 'All') {
      query = query.eq('table_sessions.payment_status', filters.payment_status);
    }
    if (filters.start_date) {
      query = query.gte('created_at', `${filters.start_date}T00:00:00`);
    }
    if (filters.end_date) {
      query = query.lte('created_at', `${filters.end_date}T23:59:59.999`);
    }
    if (filters.date) {
      const start = `${filters.date}T00:00:00`;
      const end = `${filters.date}T23:59:59.999`;
      query = query.gte('created_at', start).lte('created_at', end);
    }
    if (filters.scope === 'history' && (filters.start_date || filters.end_date)) {
      const pageSize = 1000;
      const orders = [];
      for (let offset = 0; ; offset += pageSize) {
        const batch = unwrap(
          await query.order('created_at', { ascending: false }).range(offset, offset + pageSize - 1)
        );
        orders.push(...batch.map(normalizeOrder));
        if (batch.length < pageSize) break;
      }
      return attachSessionAmounts(orders);
    }
    return attachSessionAmounts(await fetchOrders(query.limit(150)));
  },
  updateOrderStatus: async (orderId, status, note = '') => {
    await ensureStaff();
    return rpc('admin_update_order_status', {
      p_order_id: orderId,
      p_status: status,
      p_note: note,
    });
  },
  addOrderItem: async (orderId, payload) => {
    await ensureStaff();
    return rpc('admin_add_order_item', {
      p_order_id: orderId,
      p_product_id: payload.product_id,
      p_variant_name: payload.variant_name || '',
      p_quantity: payload.quantity || 1,
      p_special_instructions: payload.special_instructions || '',
    });
  },
  updateOrderItem: async (itemId, payload) => {
    await ensureStaff();
    return rpc('admin_update_order_item', {
      p_item_id: itemId,
      p_quantity: payload.quantity,
      p_special_instructions: payload.special_instructions,
    });
  },
  removeOrderItem: async (itemId) => {
    await ensureStaff();
    return rpc('admin_remove_order_item', { p_item_id: itemId });
  },
  recordPayment: async (sessionId, payload) => {
    await ensureStaff();
    return rpc('admin_record_payment', {
      p_session_id: sessionId,
      p_amount: Number(payload.amount),
      p_method: payload.method,
      p_reference_note: payload.reference_note || '',
    });
  },
  getAdminPayments: async () => {
    await ensureStaff();
    const rows = unwrap(
      await requireSupabase()
        .from('payments')
        .select('*, table_sessions(order_type,customer_name)')
        .order('created_at', { ascending: false })
        .limit(100)
    );
    const profileIds = [...new Set(rows.map((payment) => payment.recorded_by).filter(Boolean))];
    const profiles = profileIds.length
      ? unwrap(
          await requireSupabase()
            .from('profiles')
            .select('id,full_name')
            .in('id', profileIds)
        )
      : [];
    const summary = new Map();
    const payments = rows.map((payment) => {
      const method = payment.method;
      const total = summary.get(method) || { method, total: 0, count: 0 };
      total.total += Number(payment.amount);
      total.count += 1;
      summary.set(method, total);
      return {
        ...payment,
        order_type: payment.table_sessions?.order_type,
        customer_name: payment.table_sessions?.customer_name,
        recorded_by: profiles.find((profile) => profile.id === payment.recorded_by)?.full_name || 'Staff',
      };
    });
    return { payments, summary: [...summary.values()] };
  },
  getAdminPaymentsByDateRange: async ({ start_date, end_date } = {}) => {
    await ensureStaff();
    const pageSize = 1000;
    const payments = [];

    for (let offset = 0; ; offset += pageSize) {
      let query = requireSupabase()
        .from('payments')
        .select('id,amount,method,created_at,table_number,reference_note,table_sessions(order_type,customer_name)')
        .order('created_at', { ascending: false })
        .range(offset, offset + pageSize - 1);
      if (start_date) query = query.gte('created_at', `${start_date}T00:00:00`);
      if (end_date) query = query.lte('created_at', `${end_date}T23:59:59.999`);

      const batch = unwrap(await query);
      payments.push(...batch);
      if (batch.length < pageSize) break;
    }

    const summary = new Map();
    let total = 0;
    for (const payment of payments) {
      const amount = Number(payment.amount || 0);
      const method = payment.method;
      const row = summary.get(method) || { method, total: 0, count: 0 };
      row.total += amount;
      row.count += 1;
      total += amount;
      summary.set(method, row);
    }

    return { payments, count: payments.length, total, summary: [...summary.values()] };
  },

  getAdminTodayProductSales: async () => {
    await ensureStaff();
    const db = requireSupabase();
    const now = new Date();
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);

    const orders = unwrap(
      await db
        .from('orders')
        .select('id,total_amount,status,created_at,order_items(product_name,quantity,line_total)')
        .gte('created_at', start.toISOString())
        .lte('created_at', now.toISOString())
        .neq('status', 'Cancelled')
        .order('created_at', { ascending: false })
    );

    const productMap = new Map();
    let sales = 0;
    for (const order of orders || []) {
      sales += Number(order.total_amount || 0);
      for (const item of order.order_items || []) {
        const name = item.product_name || 'Unknown Product';
        const row = productMap.get(name) || { name, quantity: 0, sales: 0 };
        row.quantity += Number(item.quantity || 0);
        row.sales += Number(item.line_total || 0);
        productMap.set(name, row);
      }
    }

    const products = [...productMap.values()].sort((a, b) =>
      b.quantity - a.quantity || b.sales - a.sales
    );
    const orderCount = (orders || []).length;

    return {
      sales,
      order_count: orderCount,
      average_order: orderCount ? sales / orderCount : 0,
      products,
      top_product: products[0] || null,
    };
  },

  getAdminInvestments: async ({ start_date, end_date } = {}) => {
    await ensureStaff();
    const db = requireSupabase();
    const pageSize = 1000;
    const [investments, salesOrders] = await Promise.all([
      (async () => {
        const rows = [];
        for (let offset = 0; ; offset += pageSize) {
          let query = db
            .from('business_investments')
            .select('id,category_id,product_id,amount,investment_date,note,created_at,categories(name),products(name)')
            .order('investment_date', { ascending: false })
            .order('created_at', { ascending: false })
            .order('id', { ascending: false });
          if (start_date) query = query.gte('investment_date', start_date);
          if (end_date) query = query.lte('investment_date', end_date);
          const batch = unwrap(await query.range(offset, offset + pageSize - 1));
          rows.push(...batch);
          if (batch.length < pageSize) break;
        }
        return rows;
      })(),
      (async () => {
        const rows = [];
        for (let offset = 0; ; offset += pageSize) {
          let query = db
            .from('orders')
            .select('created_at,order_items(line_total,products(category_id))')
            .eq('status', 'Confirmed')
            .order('created_at', { ascending: true })
            .order('id', { ascending: true });
          if (start_date) query = query.gte('created_at', localDateStartIso(start_date));
          if (end_date) query = query.lt('created_at', localDateEndExclusiveIso(end_date));
          const batch = unwrap(await query.range(offset, offset + pageSize - 1));
          rows.push(...batch);
          if (batch.length < pageSize) break;
        }
        return rows;
      })(),
    ]);

    const salesByCategory = new Map();
    let sales = 0;
    for (const order of salesOrders) {
      for (const item of order.order_items || []) {
        const amount = Number(item.line_total || 0);
        const product = item.products;
        sales += amount;
        if (product?.category_id) {
          salesByCategory.set(
            product.category_id,
            (salesByCategory.get(product.category_id) || 0) + amount
          );
        }
      }
    }

    const investmentTotal = investments.reduce(
      (sum, investment) => sum + Number(investment.amount || 0),
      0
    );
    return {
      investments,
      sales_by_category: Object.fromEntries(salesByCategory),
      totals: {
        investment: investmentTotal,
        sales,
        profit_loss: sales - investmentTotal,
      },
    };
  },
  saveAdminInvestment: async (payload) => {
    const staff = await ensureStaff();
    const investment = {
      category_id: payload.category_id,
      product_id: payload.product_id || null,
      amount: Number(payload.amount),
      investment_date: payload.investment_date,
      note: String(payload.note || '').trim(),
    };
    const db = requireSupabase();
    if (payload.id) {
      return unwrap(
        await db.from('business_investments').update(investment).eq('id', payload.id).select().single()
      );
    }
    return unwrap(
      await db
        .from('business_investments')
        .insert({ ...investment, created_by: staff.id })
        .select()
        .single()
    );
  },
  deleteAdminInvestment: async (id) => {
    await ensureStaff();
    return unwrap(await requireSupabase().from('business_investments').delete().eq('id', id));
  },

  getAdminCategories: async () => {
    await ensureStaff();
    return unwrap(
      await requireSupabase().from('categories').select('*').order('display_order').order('name')
    );
  },
  createCategory: async (payload) => {
    await ensureStaff();
    return unwrap(
      await requireSupabase()
        .from('categories')
        .insert({
          name: String(payload.name).trim(),
          slug: makeSlug(payload.name),
          image_url: payload.image_url || '',
          display_order: Number(payload.display_order || 0),
          is_active: payload.is_active ?? true,
        })
        .select()
        .single()
    );
  },
  updateCategory: async (id, payload) => {
    await ensureStaff();
    const updates = { ...payload };
    if (updates.name) updates.slug = makeSlug(updates.name, id.slice(0, 4));
    delete updates.id;
    return unwrap(
      await requireSupabase().from('categories').update(updates).eq('id', id).select().single()
    );
  },
  deleteCategory: async (id) => {
    await ensureStaff();
    return unwrap(await requireSupabase().from('categories').delete().eq('id', id));
  },

  getAdminProducts: async () => {
    await ensureStaff();
    return (await getCatalog(true)).products;
  },
  createProduct: async (payload) => {
    await ensureStaff();
    const db = requireSupabase();
    const created = unwrap(
      await db
        .from('products')
        .insert({
          category_id: payload.category_id,
          name: String(payload.name).trim(),
          description: payload.description || '',
          price: Number(payload.price),
          image_url: payload.image_url || '',
          variants: payload.variants || [],
          is_available: payload.is_available ?? true,
          is_sold_out: payload.is_sold_out ?? false,
          requires_age_verification: payload.requires_age_verification ?? false,
          display_order: Number(payload.display_order || 0),
        })
        .select()
        .single()
    );
    return created;
  },
  updateProduct: async (id, payload) => {
    await ensureStaff();
    const updated = unwrap(
      await requireSupabase().from('products').update(payload).eq('id', id).select().single()
    );
    return updated;
  },
  deleteProduct: async (id) => {
    await ensureStaff();
    const db = requireSupabase();
    const { count, error } = await db
      .from('order_items')
      .select('id', { count: 'exact', head: true })
      .eq('product_id', id);
    if (error) throw new Error(error.message);
    if (count > 0) {
      return unwrap(
        await db.from('products').update({ is_available: false }).eq('id', id)
      );
    }
    return unwrap(await db.from('products').delete().eq('id', id));
  },

  updateSettings: async (payload) => {
    await ensureStaff();
    return unwrap(
      await requireSupabase().from('outlet_settings').update(payload).eq('id', 1).select().single()
    );
  },
  uploadImage: async (filename, dataUrl) => {
    await ensureStaff();
    const match = String(dataUrl || '').match(/^data:image\/([a-z0-9.+-]+);base64,(.+)$/i);
    if (!match) throw new Error('Invalid image payload');
    const extension = match[1].toLowerCase().replace('jpeg', 'jpg');
    const path = `${crypto.randomUUID()}.${extension}`;
    const binary = atob(match[2]);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const { data, error } = await requireSupabase()
      .storage.from('cafe-images')
      .upload(path, new Blob([bytes], { type: `image/${match[1]}` }), { upsert: false });
    if (error) throw new Error(error.message);
    const { data: publicUrl } = requireSupabase().storage.from('cafe-images').getPublicUrl(data.path);
    return { url: publicUrl.publicUrl, filename };
  },
};

export { supabase };
