-- Convites, ativação da conta e cancelamento do cadastro.

create function privado.resumo(p_codigo text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(coalesce(p_codigo, ''), 'UTF8')), 'hex')
$$;

create function public.gerar_convite(p_perfil uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  eu public.perfis := privado.quem('personal', 'admin');
  alvo public.perfis;
  -- Dois UUIDs aleatórios: 244 bits, impossível de adivinhar.
  v_codigo text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_validade timestamptz := now() + interval '7 days';
begin
  select * into alvo from public.perfis where id = p_perfil for update;
  perform privado.exige(alvo.id is not null and alvo.papel <> 'admin' and (eu.papel = 'admin' or alvo.id in (select privado.meus_alunos())));
  perform privado.exige(alvo.ativada_em is null, 'Esta pessoa já ativou a conta.');
  perform privado.exige(alvo.ativo, 'Recupere o cadastro antes de convidar.');
  -- Conta criada e nunca confirmada (e-mail errado, por exemplo) dá lugar ao novo convite.
  delete from auth.users where id = alvo.conta;
  insert into public.convites (perfil_id, resumo, validade, criado_por) values (alvo.id, privado.resumo(v_codigo), v_validade, eu.id)
    on conflict (perfil_id) do update set resumo = excluded.resumo, validade = excluded.validade, criado_por = excluded.criado_por, usado_em = null;
  return jsonb_build_object('codigo', v_codigo, 'validade', v_validade);
end $$;

-- Única função aberta a quem não entrou. Só quem tem o código do link recebe o nome e o e-mail.
create function public.ver_convite(p_codigo text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case
        when c.usado_em is not null then '{"situacao": "usado"}'::jsonb
        when not p.ativo then '{"situacao": "invalido"}'::jsonb
        when c.validade <= now() then '{"situacao": "vencido"}'::jsonb
        else jsonb_build_object('situacao', 'valido', 'nome', p.nome, 'email', p.email) end
    from public.convites c join public.perfis p on p.id = c.perfil_id where c.resumo = privado.resumo(p_codigo)
  ), '{"situacao": "invalido"}'::jsonb)
$$;

create function privado.convite_aceita(p_codigo text, p_email text) returns uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.convites c join public.perfis p on p.id = c.perfil_id
  where c.resumo = privado.resumo(p_codigo) and c.usado_em is null and c.validade > now() and p.ativo and p.conta is null and p.email = lower(p_email)
$$;

-- O serviço de login chama esta função antes de criar qualquer conta.
create function privado.exigir_convite(event jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when privado.convite_aceita(event -> 'user' -> 'user_metadata' ->> 'convite', event -> 'user' ->> 'email') is null
    then '{"error": {"http_code": 403, "message": "convite_invalido"}}'::jsonb else '{}'::jsonb end
$$;

-- Na mesma gravação que cria a conta, liga a conta ao cadastro e gasta o convite.
create function privado.ativar_conta() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_perfil uuid;
begin
  update public.convites set usado_em = now()
    where perfil_id = privado.convite_aceita(new.raw_user_meta_data ->> 'convite', new.email) and usado_em is null returning perfil_id into v_perfil;
  if v_perfil is null then raise exception 'convite_invalido'; end if;
  update public.perfis set conta = new.id where id = v_perfil and conta is null;
  if not found then raise exception 'convite_invalido'; end if;
  return new;
end $$;
create trigger ativar_conta after insert on auth.users for each row execute function privado.ativar_conta();

create function privado.confirmar_conta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.perfis set ativada_em = new.email_confirmed_at where conta = new.id and ativada_em is null;
  return new;
end $$;
-- O nome vem depois de "ativar_conta" na ordem alfabética, que é a ordem em que os gatilhos rodam.
create trigger confirmar_conta after insert or update of email_confirmed_at on auth.users
  for each row when (new.email_confirmed_at is not null) execute function privado.confirmar_conta();

create function public.cancelar_cadastro() returns void
language plpgsql security definer set search_path = '' as $$
declare
  eu public.perfis := privado.quem();
begin
  -- O app pede a senha de novo; aqui se confere que esse login acabou de acontecer.
  perform privado.exige(exists (
    select 1 from jsonb_array_elements(privado.lista(auth.jwt() -> 'amr')) m
    where m ->> 'method' = 'password' and to_timestamp((m ->> 'timestamp')::bigint) > now() - interval '5 minutes'), 'Confirme sua senha para cancelar o cadastro.');
  if eu.papel = 'admin' then
    perform 1 from public.perfis where papel = 'admin' for update;
    perform privado.exige(exists (select 1 from public.perfis where papel = 'admin' and ativo and ativada_em is not null and id <> eu.id), 'Esta é a última conta de administração e não pode ser cancelada.');
  end if;
  delete from public.rotinas where personal_id = eu.id and aluno_id is null;
  delete from public.perfis where id = eu.id; -- leva junto vínculos, favoritos, exercícios próprios, rotinas e treinos do aluno
  delete from auth.users where id = eu.conta;
end $$;

grant execute on function public.gerar_convite(uuid), public.cancelar_cadastro() to authenticated;
grant execute on function public.ver_convite(text) to anon, authenticated;
revoke execute on function public.gerar_convite(uuid), public.cancelar_cadastro() from public, anon;
revoke all on all functions in schema privado from public;
grant usage on schema privado to supabase_auth_admin;
grant execute on function privado.exigir_convite(jsonb) to supabase_auth_admin;
