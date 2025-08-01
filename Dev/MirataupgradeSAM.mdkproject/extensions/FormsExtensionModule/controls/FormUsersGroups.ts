/*!
 * Copyright 2024 Mirata Software
 */
import { IContext } from "mdk-core/context/IContext"
import { FormGroup } from "./mirata-types/forms-engine/form-group"
import { FormUser } from "./mirata-types/forms-engine/form-user"
import { FormRoleData } from "./mirata-types/forms-common-interfaces/formRoleData"

export class FormUsersGroups {
  private _context: IContext
  private _formService: string
  private _thisUser: FormUser
  private _groups: Array<FormGroup>
  private _users: Array<FormUser>
  private _organizationId: string

  /**
   * Class constructor
   * @param controlProxy provides MDK application access to a control, and
   *   provides a control with access to an MDK context; extends the ClientAPI
   *   class which implements the IClientAPI interface
   * @param formService the reference to the Mirata service that provides an
   *   OData-based data interface to the the cloud-based Mirata API
   */
  constructor(context: IContext, formService: string) {
    this._context = context
    this._formService = formService
  }

  /**
   * Retrieves Mirata functional group information from the Mirata offline OData data store.
   */
  public get groups(): Promise<Array<FormGroup>> {
    return (async () => {
      if (this._groups) {
        return this._groups
      }
      const oDataQueryResult = await this._context.clientAPI.read(this._formService, "UserGroups", [])
      if (!oDataQueryResult || oDataQueryResult.length === 0) {
        throw new Error(`Mirata group information was not found.`)
      }
      const formGroupList: Array<FormGroup> = []
      for (let i = 0; i < oDataQueryResult.length; i++) {
        const formRoleDataList: Array<FormRoleData> = JSON.parse(oDataQueryResult.getItem(i).roleList)
        const userGroup: FormGroup = {
          id: oDataQueryResult.getItem(i).id,
          name: oDataQueryResult.getItem(i).name,
          parentId: oDataQueryResult.getItem(i).parentId,
          roleIDs: formRoleDataList.map(formRoleData => formRoleData.roleRightId)
        }
        formGroupList.push(userGroup)
      }
      this._groups = formGroupList
      return formGroupList
    })()
  }

  /**
   * Retrieves Mirata user information for all Mirata users that the current user
   * has rights to see from the Mirata offline OData data store.
   */
  public get users(): Promise<Array<FormUser>> {
    return (async () => {
      if (this._users) {
        return this._users
      }
      const oDataQueryResult = await this._context.clientAPI.read(this._formService, "Users", [])
      if (!oDataQueryResult || oDataQueryResult.length === 0) {
        throw new Error(`Mirata user information was not found.`)
      }
      const formUserList: Array<FormUser> = []
      for (let i = 0; i < oDataQueryResult.length; i++) {
        const formUser: FormUser = {
          id: oDataQueryResult.getItem(i).id,
          firstName: oDataQueryResult.getItem(i).firstName,
          lastName: oDataQueryResult.getItem(i).lastName,
          emailAddress: oDataQueryResult.getItem(i).emailAddress,
          nickName: oDataQueryResult.getItem(i).nickName,
          // The "groupIdList" value is a stringified JSON array.
          groupIds: JSON.parse(oDataQueryResult.getItem(i).groupIdList),
          externalSystemUserId1: oDataQueryResult.getItem(i).externalSystemUserId1,
          externalSystemUserId2: oDataQueryResult.getItem(i).externalSystemUserId2,
          externalSystemUserId3: oDataQueryResult.getItem(i).externalSystemUserId3
        }
        formUserList.push(formUser)
      }
      this._users = formUserList
      return formUserList
    })()
  }

  /**
   * Retrieves Mirata user information for just the current user from the Mirata
   * offline OData data store.
   */
  public get thisUser(): Promise<FormUser> {
    return (async () => {
      if (this._thisUser) {
        return this._thisUser
      }
      const oDataQueryResult = await this._context.clientAPI.read(this._formService, "UserInfo", [])
      if (!oDataQueryResult || oDataQueryResult.length === 0) {
        throw new Error(`Mirata current user information was not found.`)
      }
      this._thisUser = {
        id: oDataQueryResult.getItem(0).id,
        firstName: oDataQueryResult.getItem(0).firstName,
        lastName: oDataQueryResult.getItem(0).lastName,
        emailAddress: oDataQueryResult.getItem(0).emailAddress,
        nickName: oDataQueryResult.getItem(0).nickName,
        // The "groupIdList" value is a stringified JSON array.
        groupIds: JSON.parse(oDataQueryResult.getItem(0).groupIdList),
        externalSystemUserId1: oDataQueryResult.getItem(0).externalSystemUserId1,
        externalSystemUserId2: oDataQueryResult.getItem(0).externalSystemUserId2,
        externalSystemUserId3: oDataQueryResult.getItem(0).externalSystemUserId3
      }
      return this._thisUser
    })()
  }

  /**
   * Determines if a Mirata user has the privilege to modify unassigned submissions
   * @param {FormUser} _user the Mirata user
   * @param {string} _formType the form type of the currently rendered form
   * @returns {boolean} true if the user can modify unassigned submissions; otherwise
   *    returns false
   */
  // TODO: this function's logic will be implemented once the current user's role rights
  // are obtained from the Mirata backend via FOIL. For now, always return false.
  public canUserModifyUnassignedSubmissions(_user: FormUser, _formType: string): boolean {
    return false
  }

  /**
   * Retrieves the organization ID of the current user.
   */
  public get organizationId(): Promise<string> {
    return (async () => {
      if (this._organizationId) {
        return this._organizationId
      }
      const oDataQueryResult = await this._context.clientAPI.read(this._formService, "UserInfo", ["organizationId"])
      if (!oDataQueryResult || oDataQueryResult.length === 0) {
        throw new Error(`Unable to obtain the organization ID of the current user.`)
      }
      return oDataQueryResult.getItem(0).organizationId
    })()
  }
}
