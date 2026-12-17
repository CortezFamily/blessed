import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import LandingPage from './LandingPage'

const signUpUrl = new URL(import.meta.env.BASE_URL, window.location.origin)
signUpUrl.searchParams.set('signup', '1')
const signInUrl = new URL(import.meta.env.BASE_URL, window.location.origin)
signInUrl.searchParams.set('signin', '1')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LandingPage signInHref={signInUrl.toString()} signUpHref={signUpUrl.toString()} />
  </StrictMode>,
)
