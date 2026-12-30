-- Tabelas e regras de leitura.
-- O app só lê tabelas, filtradas pelas regras abaixo, e só escreve pelas funções das próximas migrações.

create schema privado;

create table public.perfis (
  id uuid primary key default gen_random_uuid(),
  conta uuid unique references auth.users (id) on delete set null, -- vazia até a pessoa aceitar o convite
  ativada_em timestamptz, -- quando o e-mail foi confirmado; antes disso a pessoa ainda pode ser convidada de novo
  nome text not null check (nome = btrim(nome) and length(nome) between 1 and 80),
  email text not null unique check (email = lower(email) and length(email) <= 254 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  papel text not null check (papel in ('aluno', 'personal', 'admin')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table public.convites (
  perfil_id uuid primary key references public.perfis (id) on delete cascade, -- um por pessoa: gerar outro substitui
  resumo text not null unique, -- SHA-256 do código; o código em si nunca é guardado
  validade timestamptz not null,
  usado_em timestamptz,
  criado_por uuid references public.perfis (id) on delete set null
);

create table public.vinculos (
  id uuid primary key default gen_random_uuid(),
  personal_id uuid not null references public.perfis (id) on delete cascade,
  aluno_id uuid not null references public.perfis (id) on delete cascade,
  inicio timestamptz not null default now(),
  fim timestamptz
);
create unique index um_personal_por_aluno on public.vinculos (aluno_id) where fim is null;
create index on public.vinculos (personal_id);

create table public.exercicios (
  id text primary key default gen_random_uuid()::text,
  nome text not null check (nome = btrim(nome) and length(nome) between 1 and 80),
  grupo text not null check (grupo in ('Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Quadríceps', 'Posterior', 'Glúteos', 'Panturrilha', 'Abdômen', 'Corpo inteiro')),
  equipamento text not null check (equipamento in ('Barra', 'Halteres', 'Máquina', 'Polia', 'Peso do corpo', 'Elástico', 'Kettlebell')),
  instrucoes text not null default '' check (length(instrucoes) <= 2000),
  criado_por uuid references public.perfis (id) on delete cascade, -- vazio = catálogo geral
  ativo boolean not null default true
);
create index on public.exercicios (criado_por);

create table public.favoritos (
  personal_id uuid not null references public.perfis (id) on delete cascade,
  exercicio_id text not null references public.exercicios (id) on delete cascade,
  primary key (personal_id, exercicio_id)
);

create table public.rotinas (
  id uuid primary key default gen_random_uuid(),
  personal_id uuid references public.perfis (id) on delete set null,
  aluno_id uuid references public.perfis (id) on delete cascade, -- vazio = modelo
  nome text not null check (length(nome) <= 80),
  treinos jsonb not null check (jsonb_typeof(treinos) = 'array' and length(treinos::text) <= 300000),
  alterada boolean not null default false,
  arquivada boolean not null default false,
  revisao integer not null default 1, -- sobe a cada gravação; impede que uma aba desfaça a outra
  criada_em timestamptz not null default clock_timestamp()
);
create index on public.rotinas (aluno_id);
create index on public.rotinas (personal_id);

create table public.versoes (
  id uuid primary key default gen_random_uuid(),
  rotina_id uuid not null references public.rotinas (id) on delete cascade,
  aluno_id uuid not null references public.perfis (id) on delete cascade,
  numero integer not null,
  nome text not null,
  treinos jsonb not null,
  publicada_em timestamptz not null default clock_timestamp(),
  unique (rotina_id, numero)
);
create index on public.versoes (aluno_id, publicada_em desc);

create table public.sessoes (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.perfis (id) on delete cascade,
  versao_id uuid not null references public.versoes (id) on delete cascade,
  treino_id text not null,
  nome_treino text not null,
  dia date not null, -- no fuso do aparelho de quem treinou
  inicio timestamptz not null default now(),
  fim timestamptz,
  series jsonb not null,
  esforco smallint check (esforco between 1 and 5),
  comentario text not null default '' check (length(comentario) <= 1000),
  resposta text not null default '' check (length(resposta) <= 1000),
  respondida_em timestamptz,
  check ((fim is null) = (esforco is null))
);
create unique index um_treino_aberto_por_aluno on public.sessoes (aluno_id) where fim is null;
create index on public.sessoes (aluno_id, inicio desc);
create index on public.sessoes (versao_id);

create function privado.versao_nao_muda() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Uma versão publicada não pode ser alterada.';
end $$;
create trigger versao_nao_muda before update on public.versoes for each row execute function privado.versao_nao_muda();

-- ---- quem está chamando. Só conta quem tem cadastro ativo: desativar corta o acesso na hora.
create function privado.eu() returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.perfis where conta = (select auth.uid()) and ativo
$$;
create function privado.papel() returns text language sql stable security definer set search_path = '' as $$
  select papel from public.perfis where conta = (select auth.uid()) and ativo
$$;
create function privado.meus_alunos() returns setof uuid language sql stable security definer set search_path = '' as $$
  select v.aluno_id from public.vinculos v join public.perfis p on p.id = v.personal_id
  where v.fim is null and p.papel = 'personal' and p.id = privado.eu()
$$;

-- ---- leitura. Sem regra, nada é devolvido.
alter table public.perfis enable row level security;
alter table public.convites enable row level security;
alter table public.vinculos enable row level security;
alter table public.exercicios enable row level security;
alter table public.favoritos enable row level security;
alter table public.rotinas enable row level security;
alter table public.versoes enable row level security;
alter table public.sessoes enable row level security;

create policy ler on public.perfis for select to authenticated using (
  id = (select privado.eu()) or (select privado.papel()) = 'admin' or id in (select privado.meus_alunos()));
create policy ler on public.convites for select to authenticated using (
  (select privado.papel()) = 'admin' or perfil_id in (select privado.meus_alunos()));
create policy ler on public.vinculos for select to authenticated using (
  (select privado.papel()) = 'admin' or aluno_id = (select privado.eu()) or (personal_id = (select privado.eu()) and fim is null));
create policy ler on public.exercicios for select to authenticated using (
  (select privado.papel()) in ('personal', 'admin') and (criado_por is null or criado_por = (select privado.eu())));
create policy ler on public.favoritos for select to authenticated using (personal_id = (select privado.eu()));
create policy ler on public.rotinas for select to authenticated using (
  (aluno_id is null and personal_id = (select privado.eu())) or aluno_id in (select privado.meus_alunos()));
create policy ler on public.versoes for select to authenticated using (
  aluno_id = (select privado.eu()) or aluno_id in (select privado.meus_alunos()));
create policy ler on public.sessoes for select to authenticated using (
  aluno_id = (select privado.eu()) or aluno_id in (select privado.meus_alunos()));

-- O Supabase libera tudo por padrão; aqui só a leitura volta, e só para quem entrou.
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;
grant select on public.perfis, public.vinculos, public.exercicios, public.favoritos, public.rotinas, public.versoes, public.sessoes to authenticated;
grant select (perfil_id, validade, usado_em) on public.convites to authenticated;
grant all on all tables in schema public to service_role; -- só scripts e testes locais usam esta chave

revoke all on all functions in schema privado from public;
grant usage on schema privado to authenticated;
grant execute on function privado.eu(), privado.papel(), privado.meus_alunos() to authenticated;
