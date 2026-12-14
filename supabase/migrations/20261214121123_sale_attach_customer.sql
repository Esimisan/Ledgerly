create or replace function public.set_sale_customer(
  p_business_id uuid,
  p_sale_id     uuid,
  p_customer_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sale     record;
  v_label    text;
  v_customer record;
  v_returns  integer := 0;
begin
  if not public.has_permission(p_business_id, 'sales.create') then
    raise exception 'You do not have permission to change sales' using errcode = '42501';
  end if;

  if p_customer_id is null then
    raise exception 'Choose a customer to add to this sale';
  end if;

  -- same lock order as void_sale and create_return: sale first, then customer
  select s.id, s.sale_number, s.status, s.customer_id
    into v_sale
    from public.sales s
   where s.id = p_sale_id and s.business_id = p_business_id
     for update;

  if not found then
    raise exception 'Sale not found in this business';
  end if;

  v_label := 'S-' || lpad(v_sale.sale_number::text, greatest(4, length(v_sale.sale_number::text)), '0');

  if v_sale.status <> 'completed' then
    raise exception 'Sale % is voided and cannot be changed', v_label;
  end if;

  if v_sale.customer_id is not null then
    raise exception 'Sale % already has a customer. The customer on a sale cannot be changed', v_label;
  end if;

  select c.id, c.name, c.is_active
    into v_customer
    from public.customers c
   where c.id = p_customer_id and c.business_id = p_business_id
     for update;

  if not found then
    raise exception 'Customer not found in this business';
  end if;

  if not v_customer.is_active then
    raise exception 'This customer is deactivated. Reactivate them first, then add them to the sale';
  end if;

  update public.sales
     set customer_id = p_customer_id
   where id = p_sale_id and business_id = p_business_id;

  -- returns already made on this walk-in sale follow the sale
  update public.sale_returns
     set customer_id = p_customer_id
   where business_id = p_business_id
     and sale_id = p_sale_id
     and customer_id is null;
  get diagnostics v_returns = row_count;

  perform public.refresh_customer_stats(p_business_id, p_customer_id);

  perform public.audit_write(
    p_business_id, 'Sales', 'sales', p_sale_id, 'customer_attached',
    format('Added customer %s to sale %s', v_customer.name, v_label),
    jsonb_build_object('customer_id', p_customer_id, 'returns_linked', v_returns));

  return jsonb_build_object(
    'sale_id',       p_sale_id,
    'sale_label',    v_label,
    'customer_id',   p_customer_id,
    'customer_name', v_customer.name,
    'returns_linked', v_returns);
end;
$$;

revoke all on function public.set_sale_customer(uuid, uuid, uuid) from public, anon;
grant execute on function public.set_sale_customer(uuid, uuid, uuid) to authenticated;