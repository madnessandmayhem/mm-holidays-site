const DRAFT = "bookingform_v1"

/** Ways the family's browser can get in the way of saving a draft. */
export const theBrowser = {
  /** e.g. Chrome with cookies blocked: even looking at localStorage throws. */
  blocksStorage() {
    jest.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("Access is denied", "SecurityError")
    })
  },

  hasNoStorageSpaceLeft() {
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError")
    })
  },

  hasASavedDraft(draft: string) {
    window.localStorage.setItem(DRAFT, draft)
  },

  behavesNormallyAgain() {
    jest.restoreAllMocks()
  },
}
