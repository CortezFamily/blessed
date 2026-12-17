create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar_url text,
  created_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  visibility text not null default 'public' check (visibility in ('public', 'followers', 'private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table public.saved_posts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create index posts_author_created_idx on public.posts (author_id, created_at desc);
create index posts_created_idx on public.posts (created_at desc);
create index comments_post_created_idx on public.comments (post_id, created_at);

create or replace function public.can_view_post(target_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.posts p
    where p.id = target_post_id
      and (
        p.visibility = 'public'
        or p.author_id = (select auth.uid())
        or (
          p.visibility = 'followers'
          and exists (
            select 1
            from public.follows f
            where f.follower_id = (select auth.uid())
              and f.following_id = p.author_id
          )
        )
      )
  );
$$;

revoke all on function public.can_view_post(uuid) from public, anon;
grant execute on function public.can_view_post(uuid) to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_handle text;
  candidate_handle text;
  display_name_value text;
begin
  base_handle := lower(regexp_replace(coalesce(new.raw_user_meta_data ->> 'handle', ''), '[^a-z0-9_]', '', 'g'));
  if char_length(base_handle) < 3 then
    base_handle := 'member';
  end if;
  base_handle := left(base_handle, 24);
  display_name_value := left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), 'Member'), 40);
  candidate_handle := base_handle;

  begin
    insert into public.profiles (id, handle, display_name)
    values (new.id, candidate_handle, display_name_value);
  exception when unique_violation then
    candidate_handle := left(base_handle, 13) || '_' || left(replace(new.id::text, '-', ''), 10);
    insert into public.profiles (id, handle, display_name)
    values (new.id, candidate_handle, display_name_value);
  end;

  insert into public.user_settings (user_id) values (new.id);
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.follows enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;
alter table public.saved_posts enable row level security;

revoke all on public.profiles, public.user_settings, public.follows, public.posts,
  public.post_likes, public.comments, public.saved_posts from public, anon, authenticated;

grant select on public.profiles to authenticated;
grant update (handle, display_name, avatar_url) on public.profiles to authenticated;
grant usage on schema public to authenticated;
grant select, update on public.user_settings to authenticated;
grant select, insert, delete on public.follows to authenticated;
grant select, insert, update, delete on public.posts to authenticated;
grant select, insert, delete on public.post_likes to authenticated;
grant select, insert, update, delete on public.comments to authenticated;
grant select, insert, delete on public.saved_posts to authenticated;

create policy "authenticated users can view public profile fields"
  on public.profiles for select to authenticated using (true);
create policy "users update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "users read their own settings"
  on public.user_settings for select to authenticated
  using (user_id = (select auth.uid()));
create policy "users update their own settings"
  on public.user_settings for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "users see their own follow relationships"
  on public.follows for select to authenticated
  using (follower_id = (select auth.uid()) or following_id = (select auth.uid()));
create policy "users follow from their own account"
  on public.follows for insert to authenticated
  with check (follower_id = (select auth.uid()));
create policy "users unfollow from their own account"
  on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()));

create policy "users can read posts allowed by visibility"
  on public.posts for select to authenticated
  using (public.can_view_post(id));
create policy "users create posts for themselves"
  on public.posts for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy "users update their own posts"
  on public.posts for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()));
create policy "users delete their own posts"
  on public.posts for delete to authenticated
  using (author_id = (select auth.uid()));

create policy "users can read likes on visible posts"
  on public.post_likes for select to authenticated
  using (public.can_view_post(post_id));
create policy "users like visible posts as themselves"
  on public.post_likes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_view_post(post_id));
create policy "users remove their own likes"
  on public.post_likes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "users can read comments on visible posts"
  on public.comments for select to authenticated
  using (public.can_view_post(post_id));
create policy "users comment on visible posts as themselves"
  on public.comments for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_view_post(post_id));
create policy "users update their own comments"
  on public.comments for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "users delete their own comments"
  on public.comments for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "users can only view their own saved posts"
  on public.saved_posts for select to authenticated
  using (user_id = (select auth.uid()));
create policy "users save posts as themselves"
  on public.saved_posts for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_view_post(post_id));
create policy "users remove their own saved posts"
  on public.saved_posts for delete to authenticated
  using (user_id = (select auth.uid()));
