import { Search } from "lucide-react";

export function Brand() {
  return (
    <div className="flex items-center gap-2">
      <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
        <Search aria-hidden="true" className="size-4" />
      </span>
      <span className="text-sm font-semibold leading-tight">
        Client Acquisition
        <span className="block text-xs font-normal text-slate-500">Agent</span>
      </span>
    </div>
  );
}
