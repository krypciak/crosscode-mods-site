import { Branch } from './branch'

export const stable = new Branch({
    owner: 'CCDirectLink',
    repoName: 'CCModDB',
    branch: 'stable',
})
const testing = new Branch({
    owner: 'CCDirectLink',
    repoName: 'CCModDB',
    branch: 'testing',
    parent: stable,
})
const multi = new Branch({
    owner: 'krypciak',
    repoName: 'CCModDB',
    branch: 'multi',
    parent: stable,
})

export const branches: Record<string, Branch> = Object.fromEntries(
    [stable, testing, multi].map(branch => [branch.getName(), branch])
)
