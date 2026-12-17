import './LandingPage.css'

type LandingPageProps = {
  signInHref: string
  signUpHref: string
}

const reasons = [
  {
    number: '01',
    title: 'Share the little things',
    body: 'Post a small win, a kind thought, or a moment you want to remember.',
  },
  {
    number: '02',
    title: 'Choose your circle',
    body: 'Set each post for everyone, your followers, or just you.',
  },
  {
    number: '03',
    title: 'Find good company',
    body: 'Follow people, join the conversation, and save moments to revisit.',
  },
]

export default function LandingPage({ signInHref, signUpHref }: LandingPageProps) {
  return (
    <div className="landing-page" id="top">
      <header className="landing-header">
        <a className="landing-wordmark" href="#top" aria-label="#blessed home">
          <span>#</span>blessed<i>.</i>
        </a>
        <nav className="landing-nav-links" aria-label="Landing page navigation">
          <a href="#why-blessed">Why #blessed</a>
          <a href="#how-it-works">How it works</a>
          <a href="#your-privacy">Your privacy</a>
        </nav>
        <div className="landing-header-actions">
          <a className="landing-signin" href={signInHref}>Sign in</a>
          <a className="landing-button landing-button-small" href={signUpHref}>Create an account</a>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow"><span /> A PLACE FOR THE GOOD IN US</p>
            <h1>A little more good,<br /><em>every day.</em></h1>
            <p className="landing-hero-description">
              A thoughtful social space for the small moments, kind people, and everyday gratitude
              that make life feel a little brighter.
            </p>
            <div className="landing-hero-actions">
              <a className="landing-button" href={signUpHref}>Create your account <span aria-hidden="true">→</span></a>
              <a className="landing-text-link" href="#how-it-works">See how it works</a>
            </div>
            <p className="landing-hero-note">Start with a name, an email, and a little room to be yourself.</p>
          </div>
          <div className="landing-hero-art" role="img" aria-label="Soft morning light over a peaceful field">
            <div className="landing-art-caption">
              <span className="landing-art-spark">✳</span>
              <span>NOTICE THE GOOD<br />THAT'S ALREADY HERE</span>
            </div>
            <div className="landing-art-card">
              <span>✦</span>
              <p>Some days, showing up<br />is the whole good thing.</p>
              <small>A LITTLE REMINDER</small>
            </div>
          </div>
        </section>

        <section className="landing-intro" id="why-blessed">
          <p className="landing-eyebrow">A GENTLER KIND OF SOCIAL</p>
          <h2>More connection.<br /><em>Less pressure.</em></h2>
          <p>
            #blessed is a place to share what matters to you, appreciate the people around you,
            and keep the moments you don't want to lose. No perfect life required.
          </p>
        </section>

        <section className="landing-reasons" aria-label="What you can do on Blessed">
          {reasons.map((reason) => (
            <article className="landing-reason-card" key={reason.number}>
              <span className="landing-reason-number">{reason.number}</span>
              <h3>{reason.title}</h3>
              <p>{reason.body}</p>
            </article>
          ))}
        </section>

        <section className="landing-how" id="how-it-works">
          <div>
            <p className="landing-eyebrow">A SIMPLE PLACE TO BEGIN</p>
            <h2>Make it yours,<br /><em>one moment at a time.</em></h2>
          </div>
          <ol className="landing-steps">
            <li><span>1</span><div><h3>Create your account</h3><p>Choose your name and handle to make a little corner of your own.</p></div></li>
            <li><span>2</span><div><h3>Choose how to share</h3><p>Decide who can see each post: everyone, followers, or only you.</p></div></li>
            <li><span>3</span><div><h3>Find your people</h3><p>Follow, comment, save a moment, or simply take a look around.</p></div></li>
          </ol>
        </section>

        <section className="landing-privacy" id="your-privacy">
          <div className="landing-privacy-mark" aria-hidden="true">#</div>
          <div>
            <p className="landing-eyebrow">YOUR SPACE, YOUR PACE</p>
            <h2>Share with intention.</h2>
            <p>
              Your email stays in your account and is not shown on your profile. Choose an audience
              for each post, and update your profile details when you need to.
            </p>
          </div>
          <a href={signUpHref}>Find your little corner <span aria-hidden="true">→</span></a>
        </section>

        <section className="landing-final-cta">
          <p className="landing-eyebrow">WHEN YOU'RE READY</p>
          <h2>There's room for your story here.</h2>
          <p>Start with one small moment. See where the good takes you.</p>
          <a className="landing-button landing-button-light" href={signUpHref}>Create an account <span aria-hidden="true">→</span></a>
          <small>Already have an account? <a href={signInHref}>Sign in</a></small>
        </section>
      </main>

      <footer className="landing-footer">
        <a className="landing-wordmark" href="#top"><span>#</span>blessed<i>.</i></a>
        <p>A little more good, every day.</p>
        <a href="#your-privacy">Privacy & sharing</a>
        <span>#blessed</span>
      </footer>
    </div>
  )
}
