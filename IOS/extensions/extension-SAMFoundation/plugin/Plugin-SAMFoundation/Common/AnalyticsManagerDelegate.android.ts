declare var com;

@NativeClass()
@Interfaces([com.sap.sam.android.plugin.samfoundation.analytics.IAnalyticsManagerDelegate])
class AnalyticsManagerDelegate extends java.lang.Object {
    private _impl: any;

    public constructor(impl: IAnalyticsManagerDelegate) {
        super();
        this._impl = impl;
    }

    public onInitComplete(isSuccess: Boolean, errorMessage: String) {
        if (this._impl) {
            this._impl.onInitComplete(isSuccess, errorMessage);
        }
    }
}

export { AnalyticsManagerDelegate }
