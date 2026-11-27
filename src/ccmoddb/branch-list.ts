import { Branch, type BranchFetchFunc } from './branch'

export function getDefaultBranches(fetchFuncs: BranchFetchFunc[]) {
    const stable = new Branch(
        {
            owner: 'CCDirectLink',
            repoName: 'CCModDB',
            branch: 'stable',
        },
        fetchFuncs
    )
    const testing = new Branch(
        {
            owner: 'CCDirectLink',
            repoName: 'CCModDB',
            branch: 'testing',
            parent: stable,
        },
        fetchFuncs
    )
    const multi = new Branch(
        {
            owner: 'krypciak',
            repoName: 'CCModDB',
            branch: 'multi',
            parent: stable,
        },
        fetchFuncs
    )

    const branches: Record<string, Branch> = Object.fromEntries(
        [stable, testing, multi].map(branch => [branch.getName(), branch])
    )
    return branches
}
