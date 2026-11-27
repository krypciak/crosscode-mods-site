import '../../main'
import '../c2dl-font.css'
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

function createPackageCard({ db, pkg }: PackageWithDB): HTMLElement {
    const ccmod = pkg.metadataCCMod!
    const card = document.createElement('div')

    const icon = document.createElement('img')
    if (ccmod.icons?.['24']) {
        const branch = dbToBranch.get(db)!
        icon.src = Branch.iconUrl(branch.config, ccmod.id)
    } else {
        icon.src = '/default-mod-icon.png'
    }

    const title = document.createElement('strong')
    title.className = 'request-card-title'
    title.innerHTML = getHtmlFromCrosscodeText(ccmod.title ?? ccmod.id, { stripColors: true })

    const version = document.createElement('span')
    version.className = 'request-card-version'
    version.textContent = ccmod.version

    const authors = document.createElement('span')
    authors.textContent = typeof ccmod.authors === 'string' ? ccmod.authors : ccmod.authors?.join(', ')

    const description = document.createElement('span')
    description.innerHTML = getHtmlFromCrosscodeText(ccmod.description)

    const stars = document.createElement('span')
    stars.textContent = `⭐ ${pkg.stars ?? 0}`

    const date = document.createElement('span')
    const dateStr = new Date(pkg.lastUpdateTimestamp ?? 0).toLocaleDateString('pl-PL', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    })
    date.textContent = dateStr

    const tags = document.createElement('tags')
    tags.textContent = ccmod.tags?.join(', ') ?? ''

    const changelogButton = document.createElement('button')
    changelogButton.type = 'button'
    changelogButton.title = 'Show changelog'
    changelogButton.innerHTML = `Show changelog`

    const visitRepositoryButton = document.createElement('a')
    visitRepositoryButton.className = 'c2dl-github-icon'
    visitRepositoryButton.href = ccmod.repository
    visitRepositoryButton.target = '_blank'
    visitRepositoryButton.innerHTML = ``

    const directDownloadButton = document.createElement('a')
    directDownloadButton.className = 'c2dl-download-icon'
    directDownloadButton.type = 'button'
    directDownloadButton.href = pkg.installation[0].url

    // prettier-ignore
    card.append(icon, ' ', title, ' ', version, ' ', authors, ' ', description, ' ', stars, ' ', dateStr, ' ', tags, ' ', changelogButton, ' ', visitRepositoryButton, ' ', directDownloadButton)

    return card
}
