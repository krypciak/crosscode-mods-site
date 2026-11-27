import type { Package, PackageDB } from 'ccmoddb/build/src/types'
import gt from 'semver/functions/gt'

export interface PackageWithDB {
    db: PackageDB
    pkg: Package
}

export class PackageDbCollection {
    private highestVersionPackageCache = new Map<string, PackageWithDB>()

    constructor(public dbs: PackageDB[]) {}

    getHighestVersionPackageAvailable(modId: string): PackageWithDB | undefined {
        if (this.highestVersionPackageCache.has(modId)) return this.highestVersionPackageCache.get(modId)

        const pkg = this.findHighestVersionPackageAvailable(modId)
        if (pkg) this.highestVersionPackageCache.set(modId, pkg)
        return pkg
    }

    getAllPackageHighestVersionRecord(): Record<string, PackageWithDB> {
        const modIds = new Set<string>([...this.dbs.flatMap(db => Object.keys(db))])
        const entries = [...modIds]
            .map(modId => [modId, this.getHighestVersionPackageAvailable(modId)] as [string, PackageWithDB])
            .filter(([_, pkg]) => pkg)
        return Object.fromEntries(entries)
    }

    private findHighestVersionPackageAvailable(modId: string): PackageWithDB | undefined {
        const packages: PackageWithDB[] = []
        for (const db of this.dbs) {
            const pkg = db[modId]
            if (pkg) packages.push({ db, pkg })
        }

        if (packages.length == 0) return undefined

        let highestVersionPkg: PackageWithDB = packages[0]
        for (let i = 1; i < packages.length; i++) {
            const pkg = packages[i]

            const highestPkgV = highestVersionPkg.pkg.metadataCCMod!.version!
            const pkgV = pkg.pkg.metadataCCMod!.version!

            if (gt(pkgV, highestPkgV)) highestVersionPkg = pkg
        }

        return highestVersionPkg
    }
}
