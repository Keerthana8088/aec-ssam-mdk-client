import * as app from '@nativescript/core/application';
import { AnalyticsManagerDelegate } from './Common/AnalyticsManagerDelegate.android';

declare var com;
export class FoundationPluginManager {
    private static _instance: FoundationPluginManager;

    private secureStorage: SecureStorage;
    private config:String

    public init(context: any, storageConfig: string) {
        if(this.secureStorage){
            this.updateStorageConfig(storageConfig)
            return;
        }
        const holder = new com.sap.sam.android.plugin.samfoundation.wrapper.GenericEncryptedStorageWrapper();
        holder.init(app.android.context, storageConfig)
        this.config = storageConfig
        this.secureStorage =  new SecureStorage(holder.getInstance());
    }

    public updateStorageConfig(storageConfig: string){
        if(this.secureStorage && storageConfig != this.config){
            this.secureStorage.updateConfig(storageConfig);
            this.config = storageConfig
        }
    }

    public static getInstance(): FoundationPluginManager {
        if (!FoundationPluginManager._instance) {
            FoundationPluginManager._instance = new FoundationPluginManager();
        }
        return FoundationPluginManager._instance;
    }

    public static newSecureStorage(storageConfig: string){
        const holder = new com.sap.sam.android.plugin.samfoundation.wrapper.GenericEncryptedStorageWrapper();
        holder.testMethodsAvailability();
        holder.storeContext(app.android.context);
        holder.storeConfig(storageConfig);
        holder.test();
        const storage = holder.newStorageWithCachedData();
        return new SecureStorage(storage);
    }

    public getSecureStorage():SecureStorage{
        return this.secureStorage
    }
}

export class SecureStorage{

    private secureStorage: any;

     constructor(secureStorage:any) {
         this.secureStorage = secureStorage
     }

    public updateConfig(config){
        this.secureStorage.updateStorageConfig(config);
    }

    public putStringValue(key:String, value:String){
        return this.secureStorage.putStringValue(key,value);
    }

    public putIntegerValue(key:String, value:number){
        return this.secureStorage.putIntegerValue(key,value);
    }

    public putLongValue(key:String, value:bigint){
        return this.secureStorage.putLongValue(key,value);
    }

    public putFloatValue(key:String, value:any){
        return this.secureStorage.putFloatValue(key,value);
    }

    public putBooleanValue(key:String, value:boolean){
        return this.secureStorage.putBooleanValue(key,value);
    }


    public getStringValue(key:string) : string {
        return this.secureStorage.getStringValue(key);
    }

    public getIntegerValue(key:string): number {
        return this.secureStorage.getIntegerValue(key);
    }

    public getLongValue(key:string): bigint {
        return this.secureStorage.getLongValue(key);
    }

    public getFloatValue(key:string): number {
        return this.secureStorage.getFloatValue(key);
    }

    public getBooleanValue(key:string):boolean {
        return this.secureStorage.getLongValue(key);
    }

    public getStringValueOrDefault(key:string, defaultValue:string) {
        return this.secureStorage.getStringValueOrDefault(key, defaultValue);
    }

    public getIntegerValueOrDefault(key:string, defaultValue:number) {
        return this.secureStorage.getIntegerValueOrDefault(key, defaultValue);
    }

    public getLongValueOrDefault(key:string, defaultValue:bigint) {
        return this.secureStorage.getLongValueOrDefault(key, defaultValue);
    }

    public getFloatValueOrDefault(key:string, defaultValue:number) {
        return this.secureStorage.getFloatValueOrDefault(key, defaultValue);
    }

    public getBooleanValueOrDefault(key:string, defaultValue:boolean) {
        return this.secureStorage.getBooleanValueOrDefault(key, defaultValue);
    }


}

export class AnalyticsManager implements IAnalyticsManagerDelegate {
    private static _instance: AnalyticsManager;
    private static _context: any;
    private static _isInitCompleted: Boolean;
    private static _onInitComplete: Function;
    private _nativeAnalytics: any;

    private constructor(context: any, userData: string, onInitComplete: (context: any, isSuccess: Boolean, errorMessage: string) => void) {
        if (this._nativeAnalytics) {
            return;
        }
        const holder = new com.sap.sam.android.plugin.samfoundation.analytics.AnalyticsManager();
        const appContext = app.android.context;
        holder.initWithUserData(appContext, userData, new AnalyticsManagerDelegate(this));
        this._nativeAnalytics = holder;
    }

    public static initWithUserData(context: any, userData: string,
        onInitComplete: (context: any, isSuccess: Boolean, errorMessage: string) => void): Boolean {
        AnalyticsManager._context = context;
        AnalyticsManager._onInitComplete = onInitComplete;
        if (!AnalyticsManager._instance) {
            AnalyticsManager._instance = new AnalyticsManager(context, userData, onInitComplete);
            return true;
        }
        return false;
    }

    public static logEvent(eventName: string): Boolean {
        if (AnalyticsManager._instance && AnalyticsManager._isInitCompleted === true) {
            AnalyticsManager._instance._launchEngageActivity(eventName);
            return true;
        }
        return false;
    }

    public onInitComplete(isSuccess: Boolean, errorMessage: string) {
        AnalyticsManager._isInitCompleted = isSuccess;
        if (AnalyticsManager._onInitComplete) {
            AnalyticsManager._onInitComplete(AnalyticsManager._context, isSuccess, errorMessage);
        }
    }

    private _launchEngageActivity(eventName: string) {
        const appContext = app.android.context;
        this._nativeAnalytics?.launchEngageActivity(appContext, eventName);
    }
}
