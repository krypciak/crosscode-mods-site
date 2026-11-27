import type { Package, PackageDB } from 'ccmoddb/build/src/types'
import gt from 'semver/functions/gt'

export class PackageDbCollection {
    private highestVersionPackageCache = new Map<string, Package>()

    constructor(public dbs: PackageDB[]) {}

    getHighestVersionPackageAvailable(modId: string): Package | undefined {
        if (this.highestVersionPackageCache.has(modId)) return this.highestVersionPackageCache.get(modId)

        const pkg = this.findHighestVersionPackageAvailable(modId)
        if (pkg) this.highestVersionPackageCache.set(modId, pkg)
        return pkg
    }

    getAllPackageHighestVersionList(): Package[] {
        const modIds = new Set<string>(...this.dbs.map(db => Object.keys(db)))
        console.log(modIds)
        return [...modIds].map(modId => this.getHighestVersionPackageAvailable(modId)).filter(Boolean) as Package[]
    }

    private findHighestVersionPackageAvailable(modId: string): Package | undefined {
        const packages: Package[] = []
        for (const db of this.dbs) {
            const pkg = db[modId]
            if (pkg) packages.push(pkg)
        }

        if (packages.length == 0) return undefined

        let highestVersionPkg: Package = packages[0]
        for (let i = 1; i < packages.length; i++) {
            const pkg = packages[i]

            const highestPkgV = highestVersionPkg.metadataCCMod!.version!
            const pkgV = pkg.metadataCCMod!.version!

            if (gt(pkgV, highestPkgV)) highestVersionPkg = pkg
        }

        return highestVersionPkg
    }
}
