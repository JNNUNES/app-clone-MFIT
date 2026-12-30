-- Ações de escrita. Cada uma confere quem chama e acontece inteira ou não acontece.
-- Erro que o usuário pode ler: P0001 (padrão do raise). Cadastro inativo: MT403. Conflito de edição: MT409.

create function privado.exige(p_condicao boolean, p_mensagem text default 'Você não tem acesso a esta informação.') returns void
language plpgsql set search_path = '' as $$
begin
  if p_condicao is not true then raise exception '%', p_mensagem; end if;
end $$;

-- Devolve quem chama, exigindo cadastro ativo e, se informado, um dos perfis.
create function privado.quem(variadic p_papeis text[] default '{}') returns public.perfis
language plpgsql stable security definer set search_path = '' as $$
declare v public.perfis;
begin
  select * into v from public.perfis where conta = auth.uid() and ativo;
  if v.id is null then raise exception 'Seu cadastro não está ativo.' using errcode = 'MT403'; end if;
  perform privado.exige(cardinality(p_papeis) = 0 or v.papel = any (p_papeis));
  return v;
end $$;

-- ---- pessoas
create function privado.vincular(p_aluno uuid, p_personal uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.vinculos where aluno_id = p_aluno and personal_id = p_personal and fim is null) then return; end if;
  if p_personal is not null then
    perform 1 from public.perfis where id = p_personal and papel = 'personal' and ativo for share;
    perform privado.exige(found, 'Escolha um personal ativo.');
  end if;
  update public.vinculos set fim = now() where aluno_id = p_aluno and fim is null;
  if p_personal is not null then insert into public.vinculos (personal_id, aluno_id) values (p_personal, p_aluno); end if;
end $$;

create function public.salvar_pessoa(p_id uuid, p_nome text, p_email text, p_papel text default null, p_personal uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  eu public.perfis := privado.quem('personal', 'admin');
  alvo public.perfis;
  v_nome text := btrim(coalesce(p_nome, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_id uuid;
begin
  if p_id is not null then
    select * into alvo from public.perfis where id = p_id for update;
    perform privado.exige(alvo.id is not null and alvo.papel <> 'admin' and (eu.papel = 'admin' or alvo.id in (select privado.meus_alunos())));
    -- Depois da conta ativada, o e-mail é o login da pessoa e só o nome muda por aqui.
    perform privado.exige(alvo.ativada_em is null or v_email in ('', alvo.email), 'A conta já está ativa. O e-mail não pode mais ser trocado por aqui.');
    if alvo.ativada_em is not null then v_email := alvo.email; end if;
  end if;
  perform privado.exige(length(v_nome) between 1 and 80, 'Informe um nome de até 80 letras.');
  perform privado.exige(length(v_email) <= 254 and v_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$', 'Informe um e-mail válido.');
  begin
    if p_id is not null then
      update public.perfis set nome = v_nome, email = v_email where id = p_id;
      return p_id;
    end if;
    perform privado.exige(eu.papel = 'personal' or p_papel in ('personal', 'aluno'), 'Escolha o perfil.');
    insert into public.perfis (nome, email, papel) values (v_nome, v_email, case when eu.papel = 'personal' then 'aluno' else p_papel end) returning id into v_id;
  exception when unique_violation then
    raise exception 'Já existe um cadastro com este e-mail. Se for um aluno de outro personal, peça a troca à administração.';
  end;
  if eu.papel = 'personal' then perform privado.vincular(v_id, eu.id);
  elsif p_papel = 'aluno' and p_personal is not null then perform privado.vincular(v_id, p_personal); end if;
  return v_id;
end $$;

create function public.definir_ativo(p_id uuid, p_ativo boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  eu public.perfis := privado.quem('personal', 'admin');
  alvo public.perfis;
begin
  select * into alvo from public.perfis where id = p_id for update;
  perform privado.exige(alvo.id is not null and p_ativo is not null and alvo.papel <> 'admin' and (eu.papel = 'admin' or alvo.id in (select privado.meus_alunos())));
  update public.perfis set ativo = p_ativo where id = p_id;
  if not p_ativo and alvo.papel = 'personal' then update public.vinculos set fim = now() where personal_id = p_id and fim is null; end if;
end $$;

create function public.trocar_vinculo(p_aluno uuid, p_personal uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.quem('admin');
  perform 1 from public.perfis where id = p_aluno and papel = 'aluno' for update;
  perform privado.exige(found, 'Escolha um aluno.');
  perform privado.vincular(p_aluno, p_personal);
end $$;

-- Roda com as permissões de quem chama: cada personal só recebe os próprios alunos.
create function public.resumo_alunos(p_de date, p_ate date)
returns table (id uuid, nome text, email text, ativo boolean, criado_em timestamptz, conta uuid, ativada_em timestamptz, convite_ate timestamptz, ultimo_treino date, treinos_no_periodo bigint, tem_rotina boolean)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.nome, p.email, p.ativo, p.criado_em, p.conta, p.ativada_em, c.validade, s.ultimo, coalesce(s.no_periodo, 0),
    exists (select 1 from public.versoes v where v.aluno_id = p.id)
  from public.perfis p
  left join public.convites c on c.perfil_id = p.id and c.usado_em is null
  left join lateral (
    select max(x.dia) as ultimo, count(*) filter (where x.dia between p_de and p_ate) as no_periodo
    from public.sessoes x where x.aluno_id = p.id and x.fim is not null
  ) s on true
  where p.papel = 'aluno' and (select privado.papel()) = 'personal'
  order by p.id
$$;

-- ---- exercícios
create function public.salvar_exercicio(p_id text, p_nome text, p_grupo text, p_equipamento text, p_instrucoes text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  eu public.perfis := privado.quem('personal', 'admin');
  v_dono uuid := case when eu.papel = 'personal' then eu.id end;
  v_nome text := btrim(coalesce(p_nome, ''));
  v_id text;
begin
  if p_id is not null then
    perform 1 from public.exercicios where id = p_id and criado_por is not distinct from v_dono for update;
    perform privado.exige(found);
  end if;
  perform privado.exige(length(v_nome) between 1 and 80, 'Informe um nome de até 80 letras.');
  perform privado.exige(length(coalesce(p_instrucoes, '')) <= 2000, 'As instruções podem ter até 2000 letras.');
  begin
    if p_id is not null then
      update public.exercicios set nome = v_nome, grupo = p_grupo, equipamento = p_equipamento, instrucoes = btrim(coalesce(p_instrucoes, '')) where id = p_id;
      return p_id;
    end if;
    insert into public.exercicios (nome, grupo, equipamento, instrucoes, criado_por)
      values (v_nome, p_grupo, p_equipamento, btrim(coalesce(p_instrucoes, '')), v_dono) returning id into v_id;
    return v_id;
  exception when check_violation or not_null_violation then
    raise exception 'Escolha o grupo muscular e o equipamento.';
  end;
end $$;

create function public.arquivar_exercicio(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare eu public.perfis := privado.quem('personal', 'admin');
begin
  update public.exercicios set ativo = false where id = p_id and criado_por is not distinct from case when eu.papel = 'personal' then eu.id end;
  perform privado.exige(found);
end $$;

create function public.favoritar(p_exercicio text, p_sim boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare eu public.perfis := privado.quem('personal');
begin
  if not p_sim then delete from public.favoritos where personal_id = eu.id and exercicio_id = p_exercicio; return; end if;
  perform privado.exige(exists (select 1 from public.exercicios where id = p_exercicio and (criado_por is null or criado_por = eu.id)));
  insert into public.favoritos values (eu.id, p_exercicio) on conflict do nothing;
end $$;

-- ---- rotinas
-- Trava e devolve a rotina, se quem chama puder mexer nela e estiver com a revisão mais nova.
create function privado.minha_rotina(p_id uuid, p_eu uuid, p_revisao integer) returns public.rotinas
language plpgsql security definer set search_path = '' as $$
declare r public.rotinas;
begin
  select * into r from public.rotinas where id = p_id for update;
  perform privado.exige(r.id is not null and case when r.aluno_id is null then r.personal_id = p_eu else r.aluno_id in (select privado.meus_alunos()) end);
  if p_revisao is distinct from r.revisao then
    raise exception 'Esta rotina mudou em outra aba ou aparelho.' using errcode = 'MT409';
  end if;
  return r;
end $$;

create function public.salvar_rotina(p_id uuid, p_revisao integer, p_aluno uuid, p_nome text, p_treinos jsonb) returns public.rotinas
language plpgsql security definer set search_path = '' as $$
declare
  eu public.perfis := privado.quem('personal');
  r public.rotinas;
begin
  perform privado.exige(length(coalesce(p_nome, '')) <= 80, 'O nome pode ter até 80 letras.');
  perform privado.exige(jsonb_typeof(p_treinos) = 'array' and length(p_treinos::text) <= 300000, 'A rotina ficou grande demais para salvar.');
  if p_id is null then
    perform privado.exige(p_aluno is null or p_aluno in (select privado.meus_alunos()));
    insert into public.rotinas (personal_id, aluno_id, nome, treinos, alterada) values (eu.id, p_aluno, coalesce(p_nome, ''), p_treinos, p_aluno is not null) returning * into r;
    return r;
  end if;
  r := privado.minha_rotina(p_id, eu.id, p_revisao);
  update public.rotinas set nome = coalesce(p_nome, ''), treinos = p_treinos, alterada = aluno_id is not null, revisao = revisao + 1 where id = p_id returning * into r;
  return r;
end $$;

create function public.excluir_modelo(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare eu public.perfis := privado.quem('personal');
begin
  perform privado.exige(not exists (select 1 from public.rotinas where id = p_id and aluno_id in (select privado.meus_alunos())), 'Só um modelo pode ser excluído.');
  delete from public.rotinas where id = p_id and aluno_id is null and personal_id = eu.id;
  perform privado.exige(found);
end $$;

-- Lista de um campo do JSON; vazia se faltar ou tiver outro tipo.
create function privado.lista(p jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end
$$;
create function privado.numero_valido(p jsonb) returns boolean language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) = 'number' then (p #>> '{}')::numeric between 0 and 1000 else false end
$$;
create function privado.rotina_completa(p_nome text, p_treinos jsonb) returns boolean language sql immutable set search_path = '' as $$
  select btrim(p_nome) <> '' and jsonb_array_length(p_treinos) > 0
    and not exists (
      select 1 from jsonb_array_elements(p_treinos) t
      where coalesce(btrim(t ->> 'id'), '') = '' or coalesce(btrim(t ->> 'nome'), '') = '' or jsonb_array_length(privado.lista(t -> 'itens')) = 0)
    and not exists (
      select 1 from jsonb_array_elements(p_treinos) t, jsonb_array_elements(privado.lista(t -> 'itens')) i
      where coalesce(btrim(i ->> 'id'), '') = '' or coalesce(btrim(i ->> 'nomeExercicio'), '') = '' or jsonb_array_length(privado.lista(i -> 'series')) = 0)
    and not exists (
      select 1 from jsonb_array_elements(p_treinos) t, jsonb_array_elements(privado.lista(t -> 'itens')) i, jsonb_array_elements(privado.lista(i -> 'series')) s
      where coalesce(btrim(s ->> 'repeticoes'), '') = '' or coalesce(s ->> 'tipo', '') not in ('normal', 'aquecimento')
        or not privado.numero_valido(s -> 'descansoSeg') or not (coalesce(jsonb_typeof(s -> 'carga'), '') = 'null' or privado.numero_valido(s -> 'carga')))
$$;

create function public.publicar_rotina(p_id uuid, p_revisao integer) returns public.rotinas
language plpgsql security definer set search_path = '' as $$
declare
  eu public.perfis := privado.quem('personal');
  r public.rotinas := privado.minha_rotina(p_id, eu.id, p_revisao);
  v_treinos jsonb;
begin
  perform privado.exige(r.aluno_id is not null, 'Um modelo não é publicado. Copie-o para um aluno.');
  perform privado.exige(privado.rotina_completa(r.nome, r.treinos), 'A rotina está incompleta. Confira nomes, exercícios e séries.');
  perform 1 from public.perfis where id = r.aluno_id for update; -- duas publicações ao mesmo tempo ficam em fila

  -- Cópia com as instruções do dia: o histórico não muda com o catálogo.
  -- Só entram instruções que este personal pode ler ou que o aluno já recebeu.
  select jsonb_agg(t.v || jsonb_build_object('itens', (
    select jsonb_agg(i.v || jsonb_build_object('instrucoes', coalesce(
      (select e.instrucoes from public.exercicios e where e.id = i.v ->> 'exercicioId' and (e.criado_por is null or e.criado_por = eu.id)),
      (select ai ->> 'instrucoes' from public.versoes a, jsonb_array_elements(a.treinos) at, jsonb_array_elements(at -> 'itens') ai
        where a.aluno_id = r.aluno_id and ai ->> 'exercicioId' = i.v ->> 'exercicioId' order by a.publicada_em desc limit 1),
      '')) order by i.ordem)
    from jsonb_array_elements(t.v -> 'itens') with ordinality i (v, ordem))) order by t.ordem)
  into v_treinos from jsonb_array_elements(r.treinos) with ordinality t (v, ordem);

  insert into public.versoes (rotina_id, aluno_id, numero, nome, treinos)
    values (r.id, r.aluno_id, coalesce((select max(numero) from public.versoes where rotina_id = r.id), 0) + 1, r.nome, v_treinos);
  update public.rotinas x set arquivada = true
    where x.aluno_id = r.aluno_id and x.id <> r.id and not x.arquivada and exists (select 1 from public.versoes v where v.rotina_id = x.id);
  update public.rotinas set alterada = false, arquivada = false, revisao = revisao + 1 where id = r.id returning * into r;
  return r;
end $$;

-- ---- treino do aluno
create function public.iniciar_sessao(p_treino text, p_dia date) returns public.sessoes
language plpgsql security definer set search_path = '' as $$
declare
  eu public.perfis := privado.quem('aluno');
  s public.sessoes;
  v public.versoes;
  v_treino jsonb;
  v_series jsonb;
begin
  perform 1 from public.perfis where id = eu.id for update; -- dois toques seguidos não abrem dois treinos
  select * into s from public.sessoes where aluno_id = eu.id and fim is null;
  if found then return s; end if;

  select * into v from public.versoes where aluno_id = eu.id order by publicada_em desc limit 1;
  perform privado.exige(v.id is not null, 'Seu personal ainda não publicou um treino.');
  select t into v_treino from jsonb_array_elements(v.treinos) t where t ->> 'id' = p_treino;
  perform privado.exige(v_treino is not null, 'Este treino mudou. Volte ao início para ver o atual.');
  perform privado.exige(p_dia between current_date - 1 and current_date + 1, 'Confira a data do aparelho.');

  with anteriores as (
    select distinct on (x ->> 'exercicioId', x ->> 'numero', x ->> 'tipo') x ->> 'exercicioId' as exercicio, x ->> 'numero' as numero, x ->> 'tipo' as tipo, x -> 'carga' as carga
    from public.sessoes a, jsonb_array_elements(a.series) x
    where a.aluno_id = eu.id and a.fim is not null and (x ->> 'feita')::boolean and jsonb_typeof(x -> 'carga') = 'number'
    order by x ->> 'exercicioId', x ->> 'numero', x ->> 'tipo', a.inicio desc
  )
  select jsonb_agg(jsonb_build_object(
      'itemId', i.v ->> 'id', 'exercicioId', i.v ->> 'exercicioId', 'nome', i.v ->> 'nomeExercicio', 'numero', n.ordem, 'tipo', n.v ->> 'tipo',
      'carga', coalesce(a.carga, n.v -> 'carga'), 'repeticoes', null, 'feita', false) order by i.ordem, n.ordem)
    into v_series
    from jsonb_array_elements(v_treino -> 'itens') with ordinality i (v, ordem)
    cross join lateral jsonb_array_elements(i.v -> 'series') with ordinality n (v, ordem)
    left join anteriores a on a.exercicio = i.v ->> 'exercicioId' and a.numero = n.ordem::text and a.tipo = n.v ->> 'tipo';

  insert into public.sessoes (aluno_id, versao_id, treino_id, nome_treino, dia, series)
    values (eu.id, v.id, p_treino, v_treino ->> 'nome', p_dia, v_series) returning * into s;
  return s;
end $$;

create function privado.minha_sessao(p_id uuid) returns public.sessoes
language plpgsql security definer set search_path = '' as $$
declare s public.sessoes;
begin
  select * into s from public.sessoes where id = p_id and aluno_id = (privado.quem('aluno')).id for update;
  perform privado.exige(s.id is not null, 'Este treino não existe mais. Ele pode ter sido descartado em outro aparelho.');
  return s;
end $$;

-- Repetir a mesma chamada dá o mesmo resultado: o aparelho reenvia quando a resposta se perde.
create function public.registrar_serie(p_sessao uuid, p_item text, p_numero integer, p_carga numeric, p_repeticoes integer, p_feita boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.sessoes := privado.minha_sessao(p_sessao);
  v_posicao integer;
begin
  perform privado.exige(s.fim is null, 'Este treino já foi finalizado.');
  select n.ordem - 1 into v_posicao from jsonb_array_elements(s.series) with ordinality n (v, ordem) where n.v ->> 'itemId' = p_item and (n.v ->> 'numero')::integer = p_numero;
  perform privado.exige(v_posicao is not null, 'Série não encontrada.');
  perform privado.exige(p_carga is null or p_carga between 0 and 1000, 'Informe a carga em kg, de 0 a 1000.');
  perform privado.exige(p_feita is not null and case when p_repeticoes is null then not p_feita else p_repeticoes between 1 and 1000 end, 'Informe as repetições em número inteiro.');
  update public.sessoes set series = jsonb_set(series, array[v_posicao::text], (series -> v_posicao) || jsonb_build_object('carga', p_carga, 'repeticoes', p_repeticoes, 'feita', p_feita)) where id = s.id;
end $$;

create function public.finalizar_sessao(p_sessao uuid, p_esforco integer, p_comentario text, p_fim timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.sessoes := privado.minha_sessao(p_sessao);
begin
  if s.fim is not null then return; end if;
  perform privado.exige(p_esforco between 1 and 5, 'Escolha o esforço de 1 a 5.');
  -- A hora vem do aparelho, que pode ter finalizado sem conexão, mas nunca fica fora do possível.
  update public.sessoes set fim = least(greatest(coalesce(p_fim, now()), inicio), now()), esforco = p_esforco, comentario = left(btrim(coalesce(p_comentario, '')), 1000) where id = s.id;
end $$;

create function public.descartar_sessao(p_sessao uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.sessoes := privado.minha_sessao(p_sessao);
begin
  perform privado.exige(s.fim is null, 'Este treino já foi finalizado.');
  delete from public.sessoes where id = s.id;
end $$;

create function public.responder_feedback(p_sessao uuid, p_texto text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_texto text := left(btrim(coalesce(p_texto, '')), 1000);
begin
  perform privado.quem('personal');
  perform privado.exige(exists (select 1 from public.sessoes where id = p_sessao and fim is not null and aluno_id in (select privado.meus_alunos())));
  perform privado.exige(v_texto <> '', 'Escreva a resposta.');
  update public.sessoes set resposta = v_texto, respondida_em = now() where id = p_sessao;
end $$;

revoke all on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke all on all functions in schema privado from public;
