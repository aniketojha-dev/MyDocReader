import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";

export const metadata: Metadata = {
  title: "Workspace",
  robots: { index: false },
};

export default function WorkspacePage() {
  return <WorkspaceShell />;
}
