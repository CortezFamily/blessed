import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import './App.css'
import { isSupabaseConfigured, supabase } from './supabase.ts'

type Theme = 'light' | 'dark'
type AuthMode = 'signin' | 'signup' | 'reset'
type FeedView = 'For you' | 'Following' | 'Explore' | 'Saved'
type Visibility = 'public' | 'followers' | 'private'
type Profile = { id: string; handle: string; display_name: string; avatar_url: string | null }
type Comment = { id: string; user_id: string; body: string; created_at: string; profile: Profile | null }
type Post = {
  id: string
  author_id: string
  body: string
  visibility: Visibility
  created_at: string
  profile: Profile | null
  likes: number
  liked: boolean
  saved: boolean
  comments: Comment[]
}
type PostRow = Omit<Post, 'likes' | 'liked' | 'saved' | 'comments'> & {
  post_likes: { user_id: string }[]
  comments: (Omit<Comment, 'profile'> & { profiles: Profile | Profile[] | null })[]
  profiles: Profile | Profile[] | null
}
type Story = { name: string; avatar: string; image: string; color: string }

const stories: Story[] = [
  { name: 'Sofia', avatar: 'photo-1534528741775-53994a69daeb', image: 'photo-1470252649378-9c29740c9fa8', color: '#f0a35f' },
  { name: 'Marcus', avatar: 'photo-1506794778202-cad84cf45f1d', image: 'photo-1472396961693-142e6e269027', color: '#7fa38a' },
  { name: 'Amara', avatar: 'photo-1531123897727-8f129e1688ce', image: 'photo-1490750967868-88aa4486c946', color: '#dc8f8b' },
  { name: 'Noah', avatar: 'photo-1500648767791-00dcc994a43e', image: 'photo-1500530855697-b586d89ba3ee', color: '#89a9bf' },
  { name: 'Priya', avatar: 'photo-1534528741775-53994a69daeb', image: 'photo-1501004318641-b39e6451bec6', color: '#bb9c70' },
  { name: 'Mila', avatar: 'photo-1524504388940-b1c1722653e1', image: 'photo-1470252649378-9c29740c9fa8', color: '#a892b7' },
]

const profileAvatarChoices = [
  { label: 'Garden', url: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=256&h=256&q=80' },
  { label: 'Sunrise', url: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=256&h=256&q=80' },
  { label: 'Ocean', url: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=256&h=256&q=80' },
  { label: 'Wildflower', url: 'https://images.unsplash.com/photo-1501004318641-b39e6451bec6?auto=format&fit=crop&w=256&h=256&q=80' },
  { label: 'Kindred', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=256&h=256&q=80' },
  { label: 'Wanderer', url: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=256&h=256&q=80' },
]

const avatarCreatorIcons = ['🌱', '🌿', '☀️', '🌙', '🌸', '🦋', '🐻', '✨']
const avatarCreatorColors = ['#6d8d70', '#d99273', '#89a9bf', '#b07c87', '#b9a268', '#8778a7']
const profileAvatarBucket = 'blessed-avatars'
const maxProfilePhotoBytes = 1_500_000

function createAvatarDataUrl(icon: string, color: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="64" fill="${color}"/><text x="64" y="82" text-anchor="middle" font-size="68" font-family="sans-serif">${icon}</text></svg>`
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

function readTheme(): Theme {
  try {
    return window.localStorage.getItem('blessed-theme') === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function getInitialAuthMode(): AuthMode {
  const params = new URLSearchParams(window.location.search)
  if (params.get('signup') === '1') return 'signup'
  if (params.get('reset') === '1') return 'reset'
  return 'signin'
}

function relationOne<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? value[0] ?? null : value
}

async function fetchFeed(client: SupabaseClient, userId: string, view: FeedView): Promise<Post[]> {
  let requestedPostIds: string[] | null = null
  let followedUserIds: string[] | null = null

  if (view === 'Saved') {
    const { data, error } = await client.from('saved_posts').select('post_id').eq('user_id', userId)
    if (error) throw error
    requestedPostIds = (data ?? []).map((row) => row.post_id as string)
    if (requestedPostIds.length === 0) return []
  }

  if (view === 'Following') {
    const { data, error } = await client.from('follows').select('following_id').eq('follower_id', userId)
    if (error) throw error
    followedUserIds = [...new Set([userId, ...(data ?? []).map((row) => row.following_id as string)])]
  }

  let query = client
    .from('posts')
    .select('id,author_id,body,visibility,created_at,profiles!posts_author_id_fkey(id,handle,display_name,avatar_url),post_likes(user_id),comments(id,user_id,body,created_at,profiles!comments_user_id_fkey(id,handle,display_name,avatar_url))')
    .order('created_at', { ascending: false })
    .limit(40)

  if (requestedPostIds) query = query.in('id', requestedPostIds)
  if (followedUserIds) query = query.in('author_id', followedUserIds)

  const { data, error } = await query
  if (error) throw error

  return ((data ?? []) as unknown as PostRow[]).map((row) => {
    const likes = row.post_likes ?? []
    const comments = (row.comments ?? []).map((comment) => ({
      id: comment.id,
      user_id: comment.user_id,
      body: comment.body,
      created_at: comment.created_at,
      profile: relationOne(comment.profiles),
    })).sort((first, second) => first.created_at.localeCompare(second.created_at))

    return {
      id: row.id,
      author_id: row.author_id,
      body: row.body,
      visibility: row.visibility,
      created_at: row.created_at,
      profile: relationOne(row.profiles),
      likes: likes.length,
      liked: likes.some((like) => like.user_id === userId),
      saved: requestedPostIds?.includes(row.id) ?? false,
      comments,
    }
  })
}

function Icon({ name, filled = false }: { name: string; filled?: boolean }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const paths: Record<string, React.ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    explore: <><circle cx="12" cy="12" r="9" /><path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1Z" /></>,
    bookmark: <path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4V4.5Z" />,
    heart: <path d="M20.8 8.8c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10a4.5 4.5 0 0 1 8.8-1.3 4.5 4.5 0 0 1 8.8 1.3Z" />,
    comment: <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 8 8 0 0 1-3.5-.8L4 20l1.5-4A7.5 7.5 0 1 1 20 11.5Z" />,
    share: <><path d="M14 5h5v5M19 5l-8 8" /><path d="M17 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h6" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4 4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    sparkle: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    moon: <path d="M20.6 13A8.5 8.5 0 0 1 11 3.4 8.7 8.7 0 1 0 20.6 13Z" />,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></>,
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" {...common} fill={filled ? 'currentColor' : 'none'}>{paths[name] ?? paths.sparkle}</svg>
}

function Avatar({ url, fallback = 'photo-15357139600-9fe39cfc2664', size = 'normal' }: { url?: string | null; fallback?: string; size?: 'small' | 'normal' | 'large' }) {
  const source = url || `https://images.unsplash.com/${fallback}?auto=format&fit=crop&w=120&h=120&q=80`
  return <img className={`avatar avatar-${size}`} src={source} alt="" />
}

function getProfileSaveError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
    return 'That handle is already in use. Choose another one.'
  }
  return error instanceof Error ? error.message : 'Your profile could not be saved. Please try again.'
}

function App() {
  const [theme, setTheme] = useState<Theme>(readTheme)
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileError, setProfileError] = useState('')
  const [authMode, setAuthMode] = useState<AuthMode>(getInitialAuthMode)
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [handle, setHandle] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [profileEditorOpen, setProfileEditorOpen] = useState(false)
  const [profileDraft, setProfileDraft] = useState<Profile | null>(null)
  const [profileAvatarFile, setProfileAvatarFile] = useState<File | null>(null)
  const [profileAvatarPreview, setProfileAvatarPreview] = useState('')
  const [avatarCreatorIcon, setAvatarCreatorIcon] = useState<string>(avatarCreatorIcons[0])
  const [avatarCreatorColor, setAvatarCreatorColor] = useState<string>(avatarCreatorColors[0])
  const [profileSaveBusy, setProfileSaveBusy] = useState(false)
  const [profileEditError, setProfileEditError] = useState('')
  const [posts, setPosts] = useState<Post[]>([])
  const [suggestions, setSuggestions] = useState<Profile[]>([])
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set())
  const [loadedFeedKey, setLoadedFeedKey] = useState<string | null>(null)
  const [feedError, setFeedError] = useState('')
  const [view, setView] = useState<FeedView>('For you')
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('public')
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({})
  const [openComments, setOpenComments] = useState<string | null>(null)
  const [activeStory, setActiveStory] = useState<Story | null>(null)
  const [notice, setNotice] = useState('')
  const welcomePageUrl = new URL('welcome/', new URL(import.meta.env.BASE_URL, window.location.origin)).toString()
  const sessionUserId = session?.user.id ?? null
  const profileIsReady = Boolean(sessionUserId && profile?.id === sessionUserId)
  const currentFeedKey = profileIsReady && sessionUserId ? `${sessionUserId}:${view}` : null
  const profileLoading = Boolean(sessionUserId && !profileIsReady && !profileError)
  const feedLoading = Boolean(currentFeedKey && loadedFeedKey !== currentFeedKey)

  useEffect(() => {
    try {
      window.localStorage.setItem('blessed-theme', theme)
    } catch {
      return
    }
  }, [theme])

  useEffect(() => {
    if (!profileAvatarFile) {
      setProfileAvatarPreview('')
      return
    }

    const previewUrl = URL.createObjectURL(profileAvatarFile)
    setProfileAvatarPreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [profileAvatarFile])

  useEffect(() => {
    if (!supabase) return

    let active = true
    let activeUserId: string | null = null
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const nextUserId = nextSession?.user.id ?? null
      if (activeUserId !== nextUserId) {
        activeUserId = nextUserId
        setProfile(null)
        setProfileError('')
        setProfileEditorOpen(false)
        setProfileDraft(null)
        setProfileAvatarFile(null)
        setProfileEditError('')
        setPosts([])
        setSuggestions([])
        setFollowingIds(new Set())
        setLoadedFeedKey(null)
      }
      setSession(nextSession)
      setAuthReady(true)
    })
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) setAuthError(error.message)
      setSession(data.session)
      setAuthReady(true)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!supabase || !sessionUserId) return

    let active = true
    supabase.from('profiles').select('id,handle,display_name,avatar_url').eq('id', sessionUserId).single()
      .then(({ data, error }) => {
        if (!active) return
        if (error) setProfileError(`Your account profile could not be loaded: ${error.message}`)
        else setProfile(data as Profile)
      })

    return () => { active = false }
  }, [sessionUserId])

  useEffect(() => {
    if (!supabase || !sessionUserId || !profileIsReady || !currentFeedKey) return

    let active = true
    const requestKey = currentFeedKey
    Promise.all([
      fetchFeed(supabase, sessionUserId, view),
      supabase.from('profiles').select('id,handle,display_name,avatar_url').neq('id', sessionUserId).order('created_at', { ascending: false }).limit(4),
      supabase.from('follows').select('following_id').eq('follower_id', sessionUserId),
    ]).then(([feed, peopleResult, followsResult]) => {
      if (!active) return
      if (peopleResult.error) throw peopleResult.error
      if (followsResult.error) throw followsResult.error
      setPosts(feed)
      setSuggestions((peopleResult.data ?? []) as Profile[])
      setFollowingIds(new Set((followsResult.data ?? []).map((row) => row.following_id as string)))
      setFeedError('')
      setLoadedFeedKey(requestKey)
    }).catch((error: unknown) => {
      if (!active) return
      setFeedError(error instanceof Error ? error.message : 'The feed could not be loaded.')
      setLoadedFeedKey(requestKey)
    })

    return () => { active = false }
  }, [sessionUserId, profile?.id, profileIsReady, currentFeedKey, view])

  const visiblePosts = posts.filter((post) => `${post.profile?.display_name ?? ''} ${post.profile?.handle ?? ''} ${post.body}`.toLowerCase().includes(query.trim().toLowerCase()))

  function toggleTheme() {
    setTheme((current) => current === 'light' ? 'dark' : 'light')
  }

  function openProfileEditor() {
    if (!profile) return
    setProfileDraft(profile)
    setProfileAvatarFile(null)
    const savedCreatorIcon = avatarCreatorIcons.find((icon) =>
      avatarCreatorColors.some((color) => createAvatarDataUrl(icon, color) === profile.avatar_url),
    )
    const savedCreatorColor = avatarCreatorColors.find((color) =>
      avatarCreatorIcons.some((icon) => createAvatarDataUrl(icon, color) === profile.avatar_url),
    )
    if (savedCreatorIcon) setAvatarCreatorIcon(savedCreatorIcon)
    if (savedCreatorColor) setAvatarCreatorColor(savedCreatorColor)
    setProfileEditError('')
    setProfileMenuOpen(false)
    setProfileEditorOpen(true)
  }

  function closeProfileEditor() {
    setProfileEditorOpen(false)
    setProfileDraft(null)
    setProfileAvatarFile(null)
    setProfileEditError('')
  }

  function handleProfilePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setProfileEditError('Choose a JPG, PNG, or WebP image.')
      return
    }
    if (file.size > maxProfilePhotoBytes) {
      setProfileEditError('Choose an image smaller than 1.5 MB.')
      return
    }

    setProfileAvatarFile(file)
    setProfileDraft((current) => current ? { ...current, avatar_url: null } : current)
    setProfileEditError('')
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !session || !profileDraft) return

    const displayNameValue = profileDraft.display_name.trim()
    const handleValue = profileDraft.handle.trim().replace(/^@/, '').toLowerCase()
    if (!displayNameValue || displayNameValue.length > 40) {
      setProfileEditError('Enter a display name between 1 and 40 characters.')
      return
    }
    if (!/^[a-z0-9_]{3,24}$/.test(handleValue)) {
      setProfileEditError('Choose a handle with 3 to 24 letters, numbers, or underscores.')
      return
    }

    setProfileSaveBusy(true)
    setProfileEditError('')
    try {
      let avatarUrl = profileDraft.avatar_url
      if (profileAvatarFile) {
        const objectPath = `${session.user.id}/profile-avatar`
        const { error: uploadError } = await supabase.storage.from(profileAvatarBucket).upload(objectPath, profileAvatarFile, {
          cacheControl: '0',
          contentType: profileAvatarFile.type,
          upsert: true,
        })
        if (uploadError) throw uploadError
        avatarUrl = `${supabase.storage.from(profileAvatarBucket).getPublicUrl(objectPath).data.publicUrl}?v=${Date.now()}`
      }

      const { data, error } = await supabase
        .from('profiles')
        .update({ display_name: displayNameValue, handle: handleValue, avatar_url: avatarUrl })
        .eq('id', session.user.id)
        .select('id,handle,display_name,avatar_url')
        .single()
      if (error) throw error

      setProfile(data as Profile)
      closeProfileEditor()
      setNotice('Your profile was updated.')
      await refreshFeed()
    } catch (error) {
      setProfileEditError(getProfileSaveError(error))
    } finally {
      setProfileSaveBusy(false)
    }
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setAuthBusy(true)
    setAuthError('')
    setAuthNotice('')
    const appRedirectUrl = new URL(import.meta.env.BASE_URL, window.location.origin).toString()

    try {
      if (authMode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(authEmail.trim(), { redirectTo: appRedirectUrl })
        if (error) throw error
        setAuthNotice('If an account exists for that email, a password reset link is on its way.')
      } else if (authMode === 'signup') {
        const cleanHandle = handle.trim().toLowerCase().replace(/^@/, '')
        if (!/^[a-z0-9_]{3,24}$/.test(cleanHandle)) {
          throw new Error('Choose a handle with 3 to 24 letters, numbers, or underscores.')
        }
        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
          options: {
            emailRedirectTo: appRedirectUrl,
            data: { display_name: displayName.trim(), handle: cleanHandle },
          },
        })
        if (error) throw error
        setAuthNotice(data.session ? 'Your account is ready.' : 'Check your email to confirm your account, then sign in.')
        if (!data.session) setAuthMode('signin')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword })
        if (error) throw error
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Authentication failed. Please try again.')
    } finally {
      setAuthBusy(false)
    }
  }

  async function signOut() {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    setProfileMenuOpen(false)
    if (error) setNotice(error.message)
  }

  async function refreshFeed() {
    if (!supabase || !session) return
    try {
      const refreshed = await fetchFeed(supabase, session.user.id, view)
      setPosts(refreshed)
      setFeedError('')
    } catch (error) {
      setFeedError(error instanceof Error ? error.message : 'The feed could not be refreshed.')
    }
  }

  async function publishPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    if (!supabase || !session || !body) return
    const { error } = await supabase.from('posts').insert({ author_id: session.user.id, body, visibility })
    if (error) {
      setNotice(error.message)
      return
    }
    setDraft('')
    setView('For you')
    setNotice('Your post is live')
    await refreshFeed()
  }

  async function toggleLike(post: Post) {
    if (!supabase || !session) return
    const result = post.liked
      ? await supabase.from('post_likes').delete().eq('post_id', post.id).eq('user_id', session.user.id)
      : await supabase.from('post_likes').insert({ post_id: post.id, user_id: session.user.id })
    if (result.error) setNotice(result.error.message)
    else await refreshFeed()
  }

  async function toggleSave(post: Post) {
    if (!supabase || !session) return
    const result = post.saved
      ? await supabase.from('saved_posts').delete().eq('post_id', post.id).eq('user_id', session.user.id)
      : await supabase.from('saved_posts').insert({ post_id: post.id, user_id: session.user.id })
    if (result.error) setNotice(result.error.message)
    else await refreshFeed()
  }

  async function toggleFollow(person: Profile) {
    if (!supabase || !session) return
    const alreadyFollowing = followingIds.has(person.id)
    const result = alreadyFollowing
      ? await supabase.from('follows').delete().eq('follower_id', session.user.id).eq('following_id', person.id)
      : await supabase.from('follows').insert({ follower_id: session.user.id, following_id: person.id })
    if (result.error) {
      setNotice(result.error.message)
      return
    }
    setFollowingIds((current) => {
      const next = new Set(current)
      if (alreadyFollowing) next.delete(person.id)
      else next.add(person.id)
      return next
    })
  }

  async function addComment(event: FormEvent<HTMLFormElement>, postId: string) {
    event.preventDefault()
    const body = commentDrafts[postId]?.trim()
    if (!supabase || !session || !body) return
    const { error } = await supabase.from('comments').insert({ post_id: postId, user_id: session.user.id, body })
    if (error) {
      setNotice(error.message)
      return
    }
    setCommentDrafts((current) => ({ ...current, [postId]: '' }))
    await refreshFeed()
  }

  if (!isSupabaseConfigured || !supabase) {
    return (
      <div className="app-shell auth-shell" data-theme={theme}>
        <main className="auth-layout">
          <section className="auth-welcome">
            <a className="wordmark" href="#welcome"><span className="wordmark-hash">#</span>blessed<span className="wordmark-period">.</span></a>
            <div className="auth-welcome-copy"><span className="eyebrow">A PLACE FOR THE GOOD IN US</span><h1>A little more good,<br /><em>every day.</em></h1><p>Private accounts need a secure home behind the page.</p></div>
            <div className="auth-welcome-note"><Icon name="shield" /><span>Protected by your account and database rules.</span></div>
          </section>
          <section className="auth-panel" aria-labelledby="setup-title">
            <div className="auth-panel-top"><span className="auth-step">SECURE SETUP</span><button className="theme-toggle" type="button" onClick={toggleTheme}><Icon name={theme === 'light' ? 'moon' : 'sun'} /><span>{theme === 'light' ? 'Dark' : 'Light'}</span></button></div>
            <span className="auth-spark"><Icon name="shield" /></span>
            <h2 id="setup-title">Connect the database.</h2>
            <p className="auth-subtitle">Supabase credentials are not configured for this webpage yet.</p>
            <ol className="setup-steps"><li>Create a Supabase project.</li><li>Run both SQL migrations in <code>supabase/migrations/</code> in order.</li><li>Copy <code>.env.example</code> to <code>.env.local</code> and add the project URL and publishable key.</li></ol>
            <a className="auth-welcome-link" href={welcomePageUrl}>See the #blessed welcome page</a>
            <p className="auth-privacy">Never put a Supabase service-role key in this frontend. Row-level security protects user records.</p>
          </section>
        </main>
      </div>
    )
  }

  if (!authReady || (session && profileLoading)) {
    return <div className="app-shell auth-shell" data-theme={theme}><div className="auth-loading"><span className="auth-spinner" /><p>Opening your little corner…</p></div></div>
  }

  if (session && profileError) {
    return (
      <div className="app-shell auth-shell" data-theme={theme}>
        <main className="auth-layout">
          <section className="auth-welcome"><a className="wordmark" href="#welcome"><span className="wordmark-hash">#</span>blessed<span className="wordmark-period">.</span></a><div className="auth-welcome-copy"><span className="eyebrow">ONE QUICK SETUP STEP</span><h1>Your account<br /><em>is safe.</em></h1><p>Your identity is verified. We couldn’t load your profile records yet.</p></div><div className="auth-welcome-note"><Icon name="shield" /><span>Your session is protected.</span></div></section>
          <section className="auth-panel" aria-labelledby="profile-error-title"><span className="auth-spark"><Icon name="shield" /></span><h2 id="profile-error-title">Finish database setup.</h2><p className="auth-subtitle">Run the #blessed Supabase migration, then sign in again.</p><p className="auth-message auth-message-error" role="alert">{profileError}</p><button className="auth-submit" onClick={() => void signOut()} type="button">Sign out <span>→</span></button><p className="auth-privacy">The app will not create a local-only profile or bypass the database access rules.</p></section>
        </main>
      </div>
    )
  }

  if (!session || !profile) {
    return (
      <div className="app-shell auth-shell" data-theme={theme}>
        <main className="auth-layout">
          <section className="auth-welcome">
            <a className="wordmark" href="#welcome"><span className="wordmark-hash">#</span>blessed<span className="wordmark-period">.</span></a>
            <div className="auth-welcome-copy"><span className="eyebrow">A PLACE FOR THE GOOD IN US</span><h1>A little more good,<br /><em>every day.</em></h1><p>Small moments, kind people, and room to show up just as you are.</p></div>
            <div className="auth-welcome-note"><Icon name="shield" /><span>Your email stays private. You choose who sees each post.</span></div>
          </section>
          <section className="auth-panel" aria-labelledby="auth-title">
            <div className="auth-panel-top"><span className="auth-step">{authMode === 'signup' ? 'CREATE YOUR ACCOUNT' : authMode === 'reset' ? 'ACCOUNT RECOVERY' : 'WELCOME BACK'}</span><button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}><Icon name={theme === 'light' ? 'moon' : 'sun'} /><span>{theme === 'light' ? 'Dark' : 'Light'}</span></button></div>
            <span className="auth-spark"><Icon name="sparkle" /></span>
            <h2 id="auth-title">{authMode === 'signup' ? 'Make it yours.' : authMode === 'reset' ? 'Get back in.' : 'Welcome in.'}</h2>
            <p className="auth-subtitle">{authMode === 'signup' ? 'Create your secure account to join the community.' : authMode === 'reset' ? 'We’ll email you a secure password reset link.' : 'Sign in to find your people and your saved moments.'}</p>
            <form className="auth-form" onSubmit={submitAuth}>
              {authMode === 'signup' && <><label htmlFor="display-name">Your name</label><input id="display-name" autoComplete="name" maxLength={40} onChange={(event) => setDisplayName(event.target.value)} placeholder="What should we call you?" required value={displayName} /><label htmlFor="handle">Your handle</label><div className="handle-input"><span>@</span><input id="handle" autoComplete="username" maxLength={24} onChange={(event) => setHandle(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} placeholder="3–24 letters, numbers, or _" required value={handle} /></div></>}
              <label htmlFor="auth-email">Email</label><input id="auth-email" autoComplete="email" onChange={(event) => setAuthEmail(event.target.value)} placeholder="you@example.com" required type="email" value={authEmail} />
              {authMode !== 'reset' && <><label htmlFor="auth-password">Password</label><input id="auth-password" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} minLength={12} onChange={(event) => setAuthPassword(event.target.value)} placeholder="At least 12 characters" required type="password" value={authPassword} />{authMode === 'signin' && <button className="auth-text-link" type="button" onClick={() => { setAuthMode('reset'); setAuthError(''); setAuthNotice('') }}>Forgot password?</button>}</>}
              {(authError || authNotice) && <p className={authError ? 'auth-message auth-message-error' : 'auth-message'} role={authError ? 'alert' : 'status'}>{authError || authNotice}</p>}
              <button className="auth-submit" disabled={authBusy} type="submit">{authBusy ? 'Please wait…' : authMode === 'signup' ? 'Create secure account' : authMode === 'reset' ? 'Send reset link' : 'Sign in'} <span>→</span></button>
            </form>
            <p className="auth-switch">{authMode === 'signup' ? 'Already have an account?' : authMode === 'reset' ? 'Remember your password?' : 'New around here?'} <button type="button" onClick={() => { setAuthMode(authMode === 'signup' ? 'signin' : 'signup'); setAuthError(''); setAuthNotice('') }}>{authMode === 'signup' || authMode === 'reset' ? 'Sign in' : 'Create account'}</button></p>
            <a className="auth-welcome-link" href={welcomePageUrl}>Learn more about #blessed</a>
            <p className="auth-privacy">Your account data is protected by Supabase Auth and per-user database policies.</p>
          </section>
        </main>
      </div>
    )
  }

  const viewLabels: FeedView[] = ['For you', 'Following', 'Saved']

  return (
    <div className="app-shell" data-theme={theme}>
      <header className="topbar">
        <a className="wordmark" href="#top" onClick={() => setView('For you')} aria-label="#blessed home"><span className="wordmark-hash">#</span>blessed<span className="wordmark-period">.</span></a>
        <label className="search-field"><Icon name="search" /><input aria-label="Search #blessed" onChange={(event) => setQuery(event.target.value)} placeholder="Search people, moments, good things" value={query} /></label>
        <div className="topbar-actions"><button className="icon-button notification-button" type="button" aria-label="Notifications" onClick={() => setNotice('You’re all caught up')}><Icon name="bell" /><i /></button><button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}><Icon name={theme === 'light' ? 'moon' : 'sun'} /><span>{theme === 'light' ? 'Dark' : 'Light'}</span></button><button className="topbar-create" type="button" onClick={() => document.getElementById('post-draft')?.focus()}><Icon name="plus" /> Create</button><div className="profile-menu-anchor"><button className="profile-trigger" type="button" aria-label="Open profile menu" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen((open) => !open)}><Avatar url={profile.avatar_url} size="small" /></button>{profileMenuOpen && <div className="profile-menu"><strong>{profile.display_name}</strong><span>@{profile.handle}</span><button className="profile-edit-action" type="button" onClick={openProfileEditor}>Edit profile</button><button type="button" onClick={() => void signOut()}>Log out</button></div>}</div></div>
      </header>
      <div className="layout" id="top">
        <aside className="left-rail">
          <div className="welcome-note"><span className="welcome-spark"><Icon name="sparkle" /></span><p>A little more good<br />in your everyday.</p></div>
          <nav className="main-menu" aria-label="Main navigation">{(['For you', 'Following', 'Explore', 'Saved'] as FeedView[]).map((item) => <button key={item} className={`menu-item ${view === item ? 'menu-item-active' : ''}`} onClick={() => setView(item)} type="button"><Icon name={item === 'For you' || item === 'Following' ? 'home' : item === 'Saved' ? 'bookmark' : 'explore'} /><span>{item}</span></button>)}</nav>
          <div className="rail-divider" /><div className="rail-label">YOUR LITTLE CORNER</div>
          <button className="menu-item" type="button" onClick={openProfileEditor}><Avatar url={profile.avatar_url} size="small" /><span>Edit profile</span></button>
          <div className="rail-quote"><span>“</span><p>Collect moments,<br />not perfect days.</p><small>A LITTLE #BLESSED REMINDER</small></div>
          <div className="rail-footer"><span>Made for the good in us</span><span>About · Community · Privacy</span><span>© 2025 #blessed</span></div>
        </aside>
        <main className="feed-column">
          <section className="stories-section" aria-label="Stories"><div className="stories-heading"><div><span className="eyebrow">A MOMENT, IN MOTION</span><h1>Little stories</h1></div><button className="quiet-link" type="button" onClick={() => setNotice('You’re caught up on stories')}>See all <span>→</span></button></div>
            <div className="stories-row"><button className="story-card own-story" type="button" onClick={() => setNotice('Story publishing is coming soon')}><span className="own-story-image"><Avatar url={profile.avatar_url} /><i><Icon name="plus" /></i></span><span className="story-name">Your story</span></button>{stories.map((story) => <button className="story-card" key={story.name} type="button" onClick={() => setActiveStory(story)}><span className="story-avatar-wrap" style={{ '--story-color': story.color } as React.CSSProperties}><Avatar fallback={story.avatar} /></span><span className="story-name">{story.name}</span></button>)}</div>
          </section>
          <form className="composer" onSubmit={publishPost}><div className="composer-top"><Avatar url={profile.avatar_url} /><label className="composer-input"><span className="sr-only">Write a post</span><textarea id="post-draft" maxLength={2000} onChange={(event) => setDraft(event.target.value)} placeholder="What’s something good today?" rows={2} value={draft} /></label></div><div className="composer-bottom"><span className="composer-prompt"><Icon name="sparkle" /> Share a little light</span><div className="composer-controls"><label className="visibility-control"><span className="sr-only">Post audience</span><select aria-label="Post audience" onChange={(event) => setVisibility(event.target.value as Visibility)} value={visibility}><option value="public">Everyone</option><option value="followers">Followers</option><option value="private">Only me</option></select></label><button className="publish-button" disabled={!draft.trim()} type="submit">Share post <span>↗</span></button></div></div></form>
          <div className="feed-heading"><div><span className="eyebrow">A GOOD PLACE TO LAND</span><h2>Your feed</h2></div><div className="feed-tabs" role="tablist" aria-label="Feed filter">{viewLabels.map((label) => <button key={label} type="button" role="tab" aria-selected={view === label} className={view === label ? 'feed-tab active' : 'feed-tab'} onClick={() => setView(label)}>{label}</button>)}</div></div>
          {feedError && !feedLoading && <p className="feed-error" role="alert">{feedError}</p>}
          {feedLoading ? <div className="feed-loading"><span className="auth-spinner" /><p>Gathering good things…</p></div> : <div className="post-list">{visiblePosts.map((post) => <article className="post-card" key={post.id}>
            <header className="post-header"><div className="post-author"><Avatar url={post.profile?.avatar_url} /><div><h3>{post.profile?.display_name ?? 'Community member'}</h3><span>@{post.profile?.handle ?? 'member'} <i>·</i> {new Date(post.created_at).toLocaleDateString()}</span></div></div><button className="icon-button post-more" aria-label="Post visibility" title={`Visible to ${post.visibility}`} type="button" onClick={() => setNotice(`This post is visible to ${post.visibility === 'public' ? 'everyone' : post.visibility}`)}><Icon name={post.visibility === 'private' ? 'shield' : 'more'} /></button></header>
            <p className="post-copy">{post.body}</p>
            <div className="post-reactions"><span className="reaction-hearts"><span>♥</span><span>♥</span></span><span>{post.likes.toLocaleString()} good vibes</span><button type="button" onClick={() => setOpenComments(openComments === post.id ? null : post.id)}>{post.comments.length} comments</button></div>
            <div className="post-actions"><button className={post.liked ? 'post-action liked' : 'post-action'} type="button" onClick={() => void toggleLike(post)}><Icon name="heart" filled={post.liked} /><span>{post.liked ? 'Liked' : 'Like'}</span></button><button className="post-action" type="button" onClick={() => setOpenComments(openComments === post.id ? null : post.id)}><Icon name="comment" /><span>Comment</span></button><button className="post-action" type="button" onClick={() => setNotice('Post link copied to your clipboard')}><Icon name="share" /><span>Share</span></button><button className={`post-action post-save ${post.saved ? 'saved' : ''}`} type="button" aria-label={post.saved ? 'Remove saved post' : 'Save post'} onClick={() => void toggleSave(post)}><Icon name="bookmark" filled={post.saved} /></button></div>
            {openComments === post.id && <div className="comments-panel"><div className="comments-list">{post.comments.map((comment) => <p key={comment.id}><strong>{comment.profile?.display_name ?? 'Community'}</strong> {comment.body}</p>)}</div><form className="comment-form" onSubmit={(event) => void addComment(event, post.id)}><Avatar url={profile.avatar_url} size="small" /><input aria-label={`Add a comment to ${post.profile?.display_name ?? 'this'} post`} maxLength={1000} onChange={(event) => setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value }))} placeholder="Add something kind..." value={commentDrafts[post.id] ?? ''} /><button disabled={!commentDrafts[post.id]?.trim()} type="submit">Send</button></form></div>}
          </article>)}{visiblePosts.length === 0 && <div className="empty-feed"><span className="empty-spark"><Icon name="sparkle" /></span><h3>{view === 'Saved' ? 'Your saved moments will live here.' : 'A little quiet for now.'}</h3><p>{view === 'Saved' ? 'Bookmark a visible post to keep it close.' : 'Be the first to share a good moment.'}</p></div>}</div>}
          <p className="feed-end">You’re right where you need to be <span>✳</span></p>
        </main>
        <aside className="right-rail">
          <section className="daily-card"><div className="daily-card-top"><span className="daily-icon"><Icon name="sparkle" /></span><span>YOUR DAILY PAUSE</span></div><h2>Today is full of<br /><em>small beginnings.</em></h2><p>Take what you need. Leave a little kindness behind.</p><span className="daily-card-date">A NOTE FOR TODAY <i>·</i> DECEMBER 17</span></section>
          <section className="suggestions"><div className="side-heading"><div><span className="eyebrow">GOOD PEOPLE, GOOD COMPANY</span><h2>Find your people</h2></div></div>{suggestions.map((person) => <div className="suggestion-row" key={person.id}><Avatar url={person.avatar_url} size="small" /><div className="suggestion-info"><strong>{person.display_name}</strong><span>@{person.handle}</span></div><button className={followingIds.has(person.id) ? 'follow-button following' : 'follow-button'} type="button" onClick={() => void toggleFollow(person)}>{followingIds.has(person.id) ? 'Following' : 'Follow'}</button></div>)}{suggestions.length === 0 && <p className="suggestion-empty">Your community is just getting started.</p>}</section>
          <section className="community-note"><span className="community-mark">#</span><div><h3>Good things grow<br />when we share them.</h3><p>Posts are shown only to the audience you choose.</p></div></section>
          <div className="right-footer"><span>Your email and account settings stay private.</span><span>Community guidelines · Help</span><a href={welcomePageUrl}>About #blessed</a></div>
        </aside>
      </div>
      <nav className="mobile-nav" aria-label="Mobile navigation">{[['For you', 'home'], ['Explore', 'explore'], ['Create', 'plus'], ['Saved', 'bookmark'], ['Profile', 'user']].map(([label, icon]) => <button key={label} type="button" className={view === label || (label === 'Profile' && profileEditorOpen) ? 'mobile-active' : ''} onClick={() => label === 'Create' ? document.getElementById('post-draft')?.focus() : label === 'Profile' ? openProfileEditor() : setView(label as FeedView)}><Icon name={icon} /><span>{label}</span></button>)}</nav>
      {profileMenuOpen && <div className="mobile-profile-menu"><strong>{profile.display_name}</strong><span>@{profile.handle}</span><button className="profile-edit-action" type="button" onClick={openProfileEditor}>Edit profile</button><button type="button" onClick={() => void signOut()}>Log out</button></div>}
      {profileEditorOpen && profileDraft && <div className="profile-editor-overlay" role="presentation" onClick={closeProfileEditor}>
        <section className="profile-editor-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-editor-title" onClick={(event) => event.stopPropagation()}>
          <button className="profile-editor-close" type="button" aria-label="Close profile editor" onClick={closeProfileEditor}><Icon name="close" /></button>
          <div className="profile-editor-heading">
            <Avatar url={profileAvatarPreview || profileDraft.avatar_url} size="large" />
            <div><span className="eyebrow">YOUR LITTLE CORNER</span><h2 id="profile-editor-title">Edit your profile</h2><p>Let your people know it’s you.</p></div>
          </div>
          {profileEditError && <p className="profile-editor-error" role="alert">{profileEditError}</p>}
          <form className="profile-editor-form" onSubmit={(event) => void saveProfile(event)}>
            <label className="profile-editor-field" htmlFor="profile-display-name">Display name
              <input id="profile-display-name" autoComplete="name" maxLength={40} onChange={(event) => setProfileDraft((current) => current ? { ...current, display_name: event.target.value } : current)} required value={profileDraft.display_name} />
            </label>
            <label className="profile-editor-field" htmlFor="profile-handle">Handle
              <span className="profile-handle-input"><span>@</span><input id="profile-handle" autoComplete="username" maxLength={24} onChange={(event) => setProfileDraft((current) => current ? { ...current, handle: event.target.value } : current)} required value={profileDraft.handle} /></span>
            </label>
            <fieldset className="profile-avatar-picker">
              <legend>Choose an avatar</legend>
              <div className="profile-avatar-options">
                {profileAvatarChoices.map((choice) => {
                  const selected = !profileAvatarFile && profileDraft.avatar_url === choice.url
                  return <button key={choice.label} type="button" className={selected ? 'profile-avatar-option selected' : 'profile-avatar-option'} aria-label={`${choice.label} avatar`} aria-pressed={selected} onClick={() => { setProfileAvatarFile(null); setProfileDraft((current) => current ? { ...current, avatar_url: choice.url } : current) }}><Avatar url={choice.url} size="normal" /></button>
                })}
              </div>
            </fieldset>
            <fieldset className="profile-avatar-creator">
              <legend>Create an avatar</legend>
              <div className="avatar-creator-icons">
                {avatarCreatorIcons.map((icon) => (
                  <button
                    key={icon}
                    type="button"
                    className={avatarCreatorIcon === icon ? 'avatar-creator-icon selected' : 'avatar-creator-icon'}
                    aria-label={`Use ${icon} in your avatar`}
                    aria-pressed={avatarCreatorIcon === icon}
                    onClick={() => {
                      setAvatarCreatorIcon(icon)
                      setProfileAvatarFile(null)
                      setProfileDraft((current) => current ? { ...current, avatar_url: createAvatarDataUrl(icon, avatarCreatorColor) } : current)
                    }}
                  >
                    {icon}
                  </button>
                ))}
              </div>
              <div className="avatar-creator-colors" aria-label="Avatar background color">
                {avatarCreatorColors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={avatarCreatorColor === color ? 'avatar-creator-color selected' : 'avatar-creator-color'}
                    style={{ backgroundColor: color }}
                    aria-label={`Use ${color} as avatar background`}
                    aria-pressed={avatarCreatorColor === color}
                    onClick={() => {
                      setAvatarCreatorColor(color)
                      setProfileAvatarFile(null)
                      setProfileDraft((current) => current ? { ...current, avatar_url: createAvatarDataUrl(avatarCreatorIcon, color) } : current)
                    }}
                  />
                ))}
              </div>
              <span className="profile-editor-help">Pick a symbol and color; the preview above updates as you create.</span>
            </fieldset>
            <label className="profile-editor-field" htmlFor="profile-photo">Or upload a profile photo
              <input id="profile-photo" accept="image/jpeg,image/png,image/webp" className="profile-photo-input" onChange={handleProfilePhoto} type="file" />
              <span className="profile-editor-help">JPG, PNG, or WebP · up to 1.5 MB</span>
            </label>
            <p className="profile-editor-privacy">Your display name, handle, and avatar are visible to signed-in community members.</p>
            <div className="profile-editor-actions">
              <button className="profile-cancel-button" type="button" disabled={profileSaveBusy} onClick={closeProfileEditor}>Cancel</button>
              <button className="profile-save-button" type="submit" disabled={profileSaveBusy}>{profileSaveBusy ? 'Saving…' : 'Save changes'}</button>
            </div>
          </form>
        </section>
      </div>}
      {activeStory && <div className="story-overlay" role="presentation" onClick={() => setActiveStory(null)}><section className="story-viewer" style={{ backgroundImage: `linear-gradient(180deg,rgba(20,25,24,.12),rgba(20,25,24,.08)),url(https://images.unsplash.com/${activeStory.image}?auto=format&fit=crop&w=900&q=90)` }} role="dialog" aria-modal="true" aria-label={`${activeStory.name}'s story`} onClick={(event) => event.stopPropagation()}><div className="story-progress"><span /></div><div className="story-viewer-author"><Avatar fallback={activeStory.avatar} size="small" /><strong>{activeStory.name}</strong><span>just now</span><button type="button" aria-label="Close story" onClick={() => setActiveStory(null)}><Icon name="close" /></button></div><div className="story-viewer-caption"><span>✳</span><p>A little moment worth keeping.</p></div></section></div>}
      {notice && <div className="toast" role="status"><Icon name="sparkle" />{notice}<button type="button" aria-label="Dismiss" onClick={() => setNotice('')}><Icon name="close" /></button></div>}
    </div>
  )
}

export default App
