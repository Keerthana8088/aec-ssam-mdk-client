/*!
 * Copyright 2024 Mirata Software
 */
// eslint-disable-next-line import/no-unresolved
import { IControlProxy } from "mdk-core/context/IClientAPI" // unresolved because only a type file exists
import { ActionBarItems } from "./types"

/**
 * Manages the visibility state of the Mirata-specific action bar buttons
 * of the MDK page that presents the Mirata MDK Extension Control.
 *
 * MDK action bar button constraints:
 * - Button styles cannot be changed after instantiation
 * - Buttons cannot be dynamically enabled/disabled
 * - Only button visibility can be changed dynamically
 *
 * Mirata form "lock states":
 * - Locked (read-only): Form is not assigned to current user or any of the
 *   groups the user is member of
 * - Unlocked (editable): Form is assigned to the current user or to a group
 *   the user is member of
 * - Lock/unlock permissions are controlled by Mirata role rights
 *
 *
 * Action bar button summary:
 * 1. Save Form (floppy disk icon)
 *    - Has enabled (colored) and disabled (gray) states
 *    - Enabled button press creates new form submission if data modified
 *    - Always displayed in either enabled or disabled state
 *
 * 2. Locked Form (locked padlock icon)
 *    - Has enabled (colored) and disabled (gray) states
 *    - Enabled button press unlocks form for editing
 *    - Hidden when form is initially displayed as editable
 *
 * 3. Unlocked Form (unlocked padlock icon)
 *    - Always displayed as disabled (informational only)
 *    - Indicates form is in editable state
 *    - Hidden when form is initially displayed as editable
 *
 * Note: Once either lock state button becomes visible, one lock state button
 * will remain visible until the MDK page is dismissed.
 */
export class FormActionBarItems {
  private _controlProxy: IControlProxy
  private _isLockDisplayed = false
  private _isUnlockEnabled = false

  constructor(controlProxy: IControlProxy, modifiedUnassigned: boolean) {
    this._controlProxy = controlProxy
    this._isUnlockEnabled = modifiedUnassigned
  }

  /**
   * Updates the visibility of the action bar buttons based on current lock
   * state of the displayed form.
   *
   * Button visibility is determined by three boolean flags:
   * - isFormLocked:
   *   + Function parameter
   *   + True if the form is not assigned to the current user; otherwise false
   * - isUnlockEnabled:
   *   + Constructor parameter
   *   + True if the user has the right to modify the current form when assigned
   *     to another user or group; otherwise false
   * - isLockDisplayed:
   *   + Constructor parameter
   *   + True if either lock button is currently visible; otherwise false
   *
   * Sets the visibility mode of the five Mirata Action Bar buttons present on
   * the MDK Page that presents the Mirata MDK Extension Control. Three boolean
   * values are used to determine the visibility state of each of the five
   * buttons:
   *
   * isFormLocked
   *    Passed to this function as a parameter, it reflects if the currently
   *    rendered form is assigned to the mobile user. If the form is not
   *    assigned to the user, true is passed; otherwise, false is passed.
   * isUnlockedEnabled
   *    Passed to this class as a constructor parameter. If the user has the
   *    role assigned that allows modification of a submission not currently
   *    assigned to the user, then true is passed; otherwise false is passed.
   * isLockDisplayed
   *    Passed to this class as a constructor parameter. Reflects if the lock
   *    button has been presented.
   *
   *                 Action Bar Button Visibility Logic Table
   *
   *                   ------------------------------------------------------
   *                   | Locked  |  Locked  | Unlocked |  Save   |   Save   |
   *                   | Enabled | Disabled | Disabled | Enabled | Disabled |
   * ------------------------------------------------------------------------
   * |    isFormLocked |    T    |    T     |     F    |    F    |     T    |
   * ------------------------------------------------------------------------
   * | isLockDisplayed |    X    |    X     |     T    |    X    |     X    |
   * ------------------------------------------------------------------------
   * | isUnlockEnabled |    T    |    F     |     X    |    X    |     X    |
   * ------------------------------------------------------------------------
   *
   *                  T = true | F = false | X = don't care
   *
   * @param {boolean} isFormLocked - True if form is not assigned to current user
   * @returns {void}
   */
  public update(isFormLocked: boolean): void {
    // Start by hiding all the buttons (whether or not they are currently visible)
    this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.lockedEnabled, false)
    this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.lockedDisabled, false)
    this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.unlockedDisabled, false)
    this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.saveEnabled, false)
    this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.saveDisabled, false)

    // Now display the button(s) that should be visible (see the logic table above)

    // Lock button
    if (isFormLocked) {
      // Once the lock button is visible, either the lock button or the unlock
      // button will be visible
      this._isLockDisplayed = true
      if (this._isUnlockEnabled) {
        this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.lockedEnabled, true)
      } else {
        this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.lockedDisabled, true)
      }
    }
    // Unlock button
    if (!isFormLocked && this._isLockDisplayed) {
      this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.unlockedDisabled, true)
    }
    // Save button
    if (isFormLocked) {
      this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.saveDisabled, true)
    } else {
      this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.saveEnabled, true)
    }
  }

  /**
   * Hides all Mirata action bar buttons and resets internal state tracking
   *
   * This includes:
   * - Save button (enabled and disabled versions)
   * - Locked button (enabled and disabled versions)
   * - Unlocked button (disabled version)
   *
   * Also resets internal tracking of lock display and unlock permissions.
   *
   * @returns {void}
   */
  public hide(): void {
    this._isLockDisplayed = false
    this._isUnlockEnabled = false
    this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.lockedEnabled, false)
    this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.lockedDisabled, false)
    this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.unlockedDisabled, false)
    this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.saveEnabled, false)
    this._controlProxy.getPageProxy().setActionBarItemVisible(ActionBarItems.saveDisabled, false)
  }
}
