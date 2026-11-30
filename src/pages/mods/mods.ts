import '../../main'
import '../c2dl-font.css'
import './mods.css'
import type { PackageDB, ValidPkgCCMod } from 'ccmoddb/build/src/types'
import { KeyValueStoreHttpCache, KeyValueStoreLocalStorage } from '../../cache'
import { Branch } from '../../ccmoddb/branch'
import { getDefaultBranches } from '../../ccmoddb/branch-list'
import { PackageDbCollection, type PackageWithDB } from '../../ccmoddb/package-db-collection'
import { fuzzySearchMods } from '../../ccmoddb/mod-fuzzy-search'
import { getHtmlFromCrosscodeText } from '../../ccmoddb/colored-text'
import { getStringFromLocalisedString } from 'ccmoddb/build/src/api'

const searchBar = document.getElementById('search-bar') as HTMLInputElement
const modListContainer = document.getElementById('mod-list') as HTMLDivElement
const branchSelectContainer = document.getElementById('branch-select') as HTMLDivElement
const sortTypeSelect = document.getElementById('sort-select') as HTMLSelectElement

const packageDbCache = new KeyValueStoreHttpCache<string, PackageDB>(
    'package-db-cache',
    1000 * 60 * 60 * 24 /* 1 day */
)

const allBranches = getDefaultBranches([
    async config => {
        const cacheKey = Branch.configToName(config)
        const db = await packageDbCache.get(cacheKey)
        return db
    },
    async config => {
        const cacheKey = Branch.configToName(config)
        const db = await Branch.fetchWeb(config)
        void packageDbCache.set(cacheKey, db)
        return db
    },
])

/* branch select */
const enabledBranchesStore = new KeyValueStoreLocalStorage<'mod-list-enabled-branches', Record<string, boolean>>()
const enabledBranchesRecord = enabledBranchesStore.get('mod-list-enabled-branches') ?? {
    [Object.values(allBranches)[0].getName()]: true,
}
updateBranchSelectionList()

function setEnabledBranch(name: string, value: boolean) {
    enabledBranchesRecord[name] = value
    enabledBranchesStore.set('mod-list-enabled-branches', enabledBranchesRecord)
}
function getEnabledBranches() {
    return Object.values(allBranches).filter(branch => enabledBranchesRecord[branch.getName()])
}
function updateBranchSelectionList() {
    for (const branchName in allBranches) {
        const branch = allBranches[branchName]
        const checkbox = document.createElement('input')
        checkbox.type = 'checkbox'
        checkbox.id = `checkbox-branch-${branchName}`
        checkbox.onclick = async () => {
            setEnabledBranch(branchName, checkbox.checked)
            await setAllEntries()
            updateEntryList()
        }
        checkbox.checked = enabledBranchesRecord[branchName]

        const label = document.createElement('label')
        label.htmlFor = checkbox.id
        label.textContent = branch.config.branch

        const row = document.createElement('div')
        row.append(checkbox, label)

        branchSelectContainer.append(row)
    }
}

/* sort select */
type SortType = 'name' | 'stars' | 'date'
const sortTypeStore = new KeyValueStoreLocalStorage<'mod-list-sort', SortType>()
sortTypeSelect.value = sortTypeStore.get('mod-list-sort') ?? 'date'
sortTypeSelect.onchange = () => {
    const value = sortTypeSelect.value as SortType
    sortTypeStore.set('mod-list-sort', value)
    updateEntryList()
}

function getCurrentSort() {
    return sortTypeSelect.value as 'name' | 'stars' | 'date'
}

/* branch data */
const dbToBranch = new Map<PackageDB, Branch>()
let allEntries!: Record<string, PackageWithDB>
let ccmodToEntry = new Map<ValidPkgCCMod, PackageWithDB>()
await setAllEntries()
let currentDisplayEntries: PackageWithDB[] = []

const entryCardCache = new Map<PackageWithDB, HTMLElement>()

searchBar.addEventListener('input', () => updateEntryList())
updateEntryList()

async function refetchBranches() {
    await packageDbCache.clear()
    for (const branch of Object.values(allBranches)) branch.clearCache()
    location.reload()
}

async function createCollection(branches: Branch[]) {
    const dbs = await Promise.all(
        branches.map(async branch => {
            const db = await branch.getDb()
            dbToBranch.set(db, branch)
            return db
        })
    )
    const collection = new PackageDbCollection(dbs)
    return collection
}

async function setAllEntries() {
    const enabledBranches = getEnabledBranches()
    const collection = await createCollection(enabledBranches)
    allEntries = collection.getAllPackageHighestVersionRecord()

    for (const entry of Object.values(allEntries)) {
        ccmodToEntry.set(entry.pkg.metadataCCMod!, entry)
    }
}

function updateEntryList() {
    const query = searchBar.value
    if (!query.trim()) {
        const entries = Object.values(allEntries)
        sortEntries(entries, getCurrentSort())
        displayEntries(entries)
    } else {
        const ccmods = Object.values(allEntries).map(entry => entry.pkg.metadataCCMod!)
        const ccmodsFuzzied = fuzzySearchMods(ccmods, query)
        const packagesFuzzied = ccmodsFuzzied.map(ccmod => ccmodToEntry.get(ccmod)!)
        displayEntries(packagesFuzzied)
    }
}
function sortEntries(entries: PackageWithDB[], sortType: 'name' | 'stars' | 'date') {
    entries.sort((a, b) =>
        getStringFromLocalisedString(a.pkg.metadataCCMod!.title).localeCompare(
            getStringFromLocalisedString(b.pkg.metadataCCMod!.title)
        )
    )
    if (sortType == 'name') {
    } else if (sortType == 'stars') {
        entries.sort((a, b) => {
            const ta = a.pkg.stars || -100
            const tb = b.pkg.stars || -100
            return tb - ta
        })
    } else if (sortType == 'date') {
        entries.sort((a, b) => {
            const ta = a.pkg.lastUpdateTimestamp || -100
            const tb = b.pkg.lastUpdateTimestamp || -100
            return tb - ta
        })
    }
}

function displayEntries(entries: PackageWithDB[]) {
    currentDisplayEntries = entries
    modListContainer.replaceChildren(...entries.map(getPackageCard))
}

function getPackageCard(entry: PackageWithDB): HTMLElement {
    if (entryCardCache.has(entry)) return entryCardCache.get(entry)!
    const card = createPackageCard(entry)
    entryCardCache.set(entry, card)
    return card
}

/* DISCLAMER: styling vibe coded */
function createPackageCard({ db, pkg }: PackageWithDB): HTMLElement {
    const ccmod = pkg.metadataCCMod!
    const card = document.createElement('div')
    card.className = 'c2dl-list-entry'

    const icon = document.createElement('img')
    icon.className = 'c2dl-entry-icon'
    icon.alt = ''
    icon.loading = 'lazy'
    icon.decoding = 'async'
    if (ccmod.icons?.['24']) {
        const branch = dbToBranch.get(db)!
        icon.src = Branch.iconUrl(branch.config, ccmod.id)
    } else {
        icon.src = '/default-mod-icon.png'
    }
    icon.onerror = () => {
        icon.onerror = null
        icon.src = '/default-mod-icon.png'
    }

    const entry = document.createElement('div')
    entry.className = 'c2dl-entry'

    const content = document.createElement('div')
    content.className = 'c2dl-entry-content'

    const name = document.createElement('span')
    name.className = 'c2dl-entry-name'

    const title = document.createElement('span')
    title.className = 'c2dl-entry-title'
    title.innerHTML = getHtmlFromCrosscodeText(ccmod.title ?? ccmod.id, { stripColors: true })

    const version = document.createElement('span')
    version.className = 'c2dl-entry-version'
    version.textContent = ccmod.version

    const authors = document.createElement('span')
    authors.className = 'c2dl-entry-authors'
    authors.textContent = typeof ccmod.authors === 'string' ? ccmod.authors : ccmod.authors?.join(', ')

    const stars = document.createElement('span')
    stars.className = 'c2dl-entry-stars'
    stars.textContent = String(pkg.stars ?? 0)

    name.append(title, ' (', version, ') by ', authors, ' (⭐', stars, ')')

    const codename = document.createElement('span')
    codename.className = 'c2dl-entry-codename'
    codename.textContent = `(${ccmod.id})`

    const description = document.createElement('span')
    description.className = 'c2dl-entry-description'
    description.innerHTML = getHtmlFromCrosscodeText(ccmod.description)

    content.append(name, codename, description)

    const tagList = ccmod.tags?.filter(tag => tag !== 'externaltool') ?? []
    if (tagList.length) {
        const tags = document.createElement('span')
        tags.className = 'c2dl-entry-tags'
        tags.textContent = `Tags: ${tagList.join(', ')}`
        content.append(tags)
    }

    const date = document.createElement('span')
    date.className = 'c2dl-entry-date'
    const dateStr = new Date(pkg.lastUpdateTimestamp ?? 0).toLocaleDateString(undefined, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    })
    date.textContent = `Updated ${dateStr}`
    content.append(date)

    entry.append(content)

    const links = document.createElement('div')
    links.className = 'c2dl-entry-links'

    links.append(createLinkButton(ccmod.repository, `Repository (${ccmod.id})`, 'c2dl-github-icon'))

    if (pkg.installation[0]) {
        links.append(createLinkButton(pkg.installation[0].url, `Download (${ccmod.id})`, 'c2dl-download-icon'))
    }

    if (pkg.releasePages?.[0]) {
        links.append(
            createLinkButton(pkg.releasePages[0].url, `Latest release page (${ccmod.id})`, 'c2dl-changelog-icon')
        )
    }

    card.append(icon, entry, links)

    return card
}

function createLinkButton(href: string, title: string, iconClass: string): HTMLAnchorElement {
    const link = document.createElement('a')
    link.className = 'c2dl-data-link'
    link.href = href
    link.target = '_blank'
    link.rel = 'noopener'
    link.title = title

    const icon = document.createElement('div')
    icon.className = `c2dl-link-icon ${iconClass}`
    link.append(icon)

    return link
}
