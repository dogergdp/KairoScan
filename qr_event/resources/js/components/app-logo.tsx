export default function AppLogo() {
    return (
        <div className="flex items-center">
            <img
                src="/images/app-logo.svg"
                alt="KairoScan Logo"
                className="h-9 w-9 object-contain rounded-sm"
            />
            <p className="ml-2.5 text-lg font-black tracking-tight text-foreground">KairoScan</p>
        </div>
    );
}
