import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div
      className="min-h-screen bg-gray-950 flex items-center justify-center px-4"
      style={{
        backgroundImage:
          "radial-gradient(circle at 1px 1px, #1e293b 1px, transparent 0)",
        backgroundSize: "32px 32px",
      }}
    >
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2">
            <span className="text-red-500 font-bold text-3xl">●</span>
            <span className="font-bold text-2xl tracking-tight text-white">IncidentPilot</span>
          </div>
          <p className="text-gray-400 text-sm">AI-powered incident response</p>
          <div className="inline-flex items-center gap-1.5 bg-red-950/40 border border-red-900/50 rounded-full px-3 py-1 mt-1">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            <span className="text-red-400 text-xs font-medium">Live monitoring active</span>
          </div>
        </div>

        <SignIn
          appearance={{
            variables: {
              colorPrimary: "#dc2626",
              colorBackground: "#1e293b",
              colorInputBackground: "#0f172a",
              colorInputText: "#ffffff",
              colorText: "#ffffff",
              colorTextSecondary: "#e2e8f0",
              colorNeutral: "#ffffff",
              colorDanger: "#f87171",
              borderRadius: "0.5rem",
              fontFamily: "inherit",
            },
            elements: {
              card: { border: "1px solid #334155", boxShadow: "0 25px 50px -12px rgba(0,0,0,0.8)" },
              socialButtonsBlockButton: {
                backgroundColor: "#0f172a",
                border: "1px solid #475569",
                color: "#ffffff",
              },
              socialButtonsBlockButtonText: { color: "#ffffff", fontWeight: "500" },
              dividerLine: { backgroundColor: "#334155" },
              dividerText: { color: "#94a3b8" },
              formFieldLabel: { color: "#e2e8f0", fontWeight: "500" },
              formFieldInput: { backgroundColor: "#0f172a", border: "1px solid #475569", color: "#ffffff" },
              footerActionText: { color: "#94a3b8" },
              footerActionLink: { color: "#f87171" },
            },
          }}
        />
      </div>
    </div>
  );
}
