import type { PackageDB } from 'ccmoddb/build/src/types'

export interface BranchConfig {
    owner: string
    repoName: string
    branch: string
    parent?: Branch
}
export type BranchFetchFunc = (config: BranchConfig) => Promise<PackageDB | undefined>
export class Branch {
    private cached?: Promise<PackageDB>

    static async fetchWeb(config: BranchConfig): Promise<PackageDB> {
        const { owner, repoName, branch } = config
        const res = await fetch(`https://raw.githubusercontent.com/${owner}/${repoName}/${branch}/npDatabase.json`)
        if (!res.ok) throw new Error(`Failed to fetch ${branch}: ${res.status}`)
        return (await res.json()) as PackageDB
    }

    constructor(
        public config: BranchConfig,
        public fetchFunctions: BranchFetchFunc[] = [Branch.fetchWeb]
    ) {}

    async fetch(): Promise<PackageDB> {
        for (const func of this.fetchFunctions) {
            try {
                const res = await func(this.config)
                if (res) return res
            } catch (e) {
                console.error('fetch function failed for branch', this.getName(), e)
            }
        }
        throw new Error('all branch functions failed for branch ' + this.getName())
    }

    async getDb(): Promise<PackageDB> {
        return (this.cached ??= this.fetch())
    }

    async getDbs(): Promise<PackageDB[]> {
        return [
            //
            await this.getDb(),
            ...((await this.config.parent?.getDbs()) ?? []),
        ]
    }

    getName() {
        return '@' + this.config.owner + '/' + this.config.repoName + '/' + this.config.branch
    }
}
