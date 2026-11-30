import { githubClientId } from './auth'
import { getGithubToken, isLoggedIn, logoutGithub } from './auth'
import { setOAuthState, setPkceChallenge } from './auth-security'
import { getUserInfo, type GithubUserInfo } from './user-info'
import { githubUserInfoCache } from './ui-common'

let defaultAvatarDataUri: string

const githubLoginLogoutLink = document.getElementById('githubLoginLogoutLink') as HTMLLinkElement
const githubUsername = document.getElementById('githubUsername') as HTMLSpanElement
const githubAvatar = document.getElementById('githubAvatar') as HTMLImageElement

const pageNavToggle = document.getElementById('page-nav-toggle')
const pageNav = document.getElementById('page-nav')

if (pageNavToggle instanceof HTMLButtonElement && pageNav instanceof HTMLElement) {
    const setPageNavOpen = (open: boolean) => {
        pageNav.classList.toggle('open', open)
        pageNavToggle.setAttribute('aria-expanded', String(open))
    }

    pageNavToggle.onclick = () => setPageNavOpen(pageNavToggle.getAttribute('aria-expanded') !== 'true')

    document.addEventListener('click', event => {
        if (!pageNav.classList.contains('open') || !(event.target instanceof Node)) return
        if (pageNav.contains(event.target) || pageNavToggle.contains(event.target)) return
        setPageNavOpen(false)
    })

    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !pageNav.classList.contains('open')) return
        setPageNavOpen(false)
        pageNavToggle.focus()
    })
}

// pages are served with clean urls (`/check-mod` -> `check-mod.html`),
// but `/check-mod.html` still works when hit directly
function normalizePath(pathname: string): string {
    return pathname.replace(/\.html$/, '')
}

export function updateActiveNavLink() {
    const here = normalizePath(location.pathname)
    for (const a of document.querySelectorAll<HTMLAnchorElement>('.page-nav a')) {
        const href = normalizePath(new URL(a.getAttribute('href') ?? '.', location.origin).pathname)
        if (href == here) a.setAttribute('aria-current', 'page')
        else a.removeAttribute('aria-current')
    }
}

export async function updateGithubUiElements() {
    const token = await getGithubToken()
    const loggedIn = !!token && (await isLoggedIn())

    const userData = loggedIn ? await getUserInfo(token, githubUserInfoCache) : undefined

    updateUsernameSpan(userData)
    updateAvatarImage(userData)

    await Promise.all([updateLoginLogoutLink(loggedIn)])
}

async function updateLoginLogoutLink(loggedIn: boolean) {
    if (loggedIn) {
        githubLoginLogoutLink.textContent = 'Logout'
        githubLoginLogoutLink.href = '#'
        githubLoginLogoutLink.onclick = event => {
            event.preventDefault()
            logoutGithub()
        }
    } else {
        githubLoginLogoutLink.textContent = 'Login with GitHub'

        const state = setOAuthState()
        const codeChallenge = await setPkceChallenge()

        githubLoginLogoutLink.href =
            `https://github.com/login/oauth/authorize` +
            `?client_id=${githubClientId}` +
            `&state=${state}` +
            `&code_challenge=${codeChallenge}` +
            `&code_challenge_method=S256`
        githubLoginLogoutLink.onclick = () => {}
    }
}

function updateUsernameSpan(userData: GithubUserInfo | undefined) {
    const name = userData?.name ?? ''
    githubUsername.textContent = name
}

function updateAvatarImage(userData: GithubUserInfo | undefined) {
    const name = userData?.name ?? ''
    defaultAvatarDataUri ??= githubAvatar.src
    githubAvatar.src = userData?.avatar_url ?? defaultAvatarDataUri
    githubAvatar.alt = name
    githubAvatar.title = name
}
