import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="space-y-4 text-center">
        <div className="flex items-center justify-center gap-2 mb-8">
          <span className="text-red-500 font-bold text-2xl">●</span>
          <span className="font-semibold text-xl tracking-tight text-white">IncidentPilot</span>
        </div>
        <SignUp />
      </div>
    </div>
  );
}
