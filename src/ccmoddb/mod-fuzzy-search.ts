import { getStringFromLocalisedString } from 'ccmoddb/build/src/api'
import type { ValidPkgCCMod } from 'ccmoddb/build/src/types'
import fuzzysort from 'fuzzysort'

export function fuzzySearchMods<T extends ValidPkgCCMod>(mods: T[], query: string): T[] {
    const results = fuzzysort.go(query, mods, {
        keys: [
            'id',
            (mod: T) => getStringFromLocalisedString(mod.title),
            (mod: T) => getStringFromLocalisedString(mod.description),
            'version',
            (mod: T) => (typeof mod.authors === 'string' ? mod.authors : mod.authors?.join(' ')) ?? '',
            (mod: T) => mod.tags?.join(' ') ?? '',
        ],
        scoreFn: a => {
            const id = (a[0]?.score ?? 0) * 1000
            const name = (a[1]?.score ?? 0) * 3000
            const description = (a[2]?.score ?? 0) * 700
            const version = (a[3]?.score ?? 0) * 700
            const author = (a[4]?.score ?? 0) * 1000
            const tag = (a[5]?.score ?? 0) * 1000
            return Math.max(id, name, description, version, author, tag)
        },
        threshold: 0.3,
        limit: 100,
    })
    mods = results.map(res => res.obj)

    return mods
}
