import { KeyValueStoreLocalStorage } from '../../cache'

const downloadWarningStore = new KeyValueStoreLocalStorage<'mod-list-download-warning-dismissed', boolean>()

/* vibe coded */
export function setupDownloadWarning(modListContainer: HTMLElement) {
    const dialog = document.getElementById('download-warning')
    const downloadLink = document.getElementById('download-warning-download')
    const closeButton = document.getElementById('download-warning-close')
    const rememberCheckbox = document.getElementById('download-warning-remember')

    if (
        !(dialog instanceof HTMLDialogElement) ||
        !(downloadLink instanceof HTMLAnchorElement) ||
        !(closeButton instanceof HTMLButtonElement) ||
        !(rememberCheckbox instanceof HTMLInputElement)
    ) {
        return
    }

    const isDismissed = () => downloadWarningStore.get('mod-list-download-warning-dismissed') === true

    closeButton.addEventListener('click', () => dialog.close())

    dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close()
    })

    dialog.addEventListener('close', () => {
        if (rememberCheckbox.checked) downloadWarningStore.set('mod-list-download-warning-dismissed', true)
    })

    downloadLink.addEventListener('click', () => {
        // let the link open before removing the dialog from the top layer
        setTimeout(() => dialog.close(), 0)
    })

    modListContainer.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return
        const link = event.target.closest<HTMLAnchorElement>('a.c2dl-download-link')
        if (!link || isDismissed()) return
        if (
            event instanceof MouseEvent &&
            (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
        ) {
            return
        }

        event.preventDefault()
        downloadLink.href = link.href
        rememberCheckbox.checked = false
        dialog.showModal()
    })
}
