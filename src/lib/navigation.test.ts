import { describe, expect, it } from "vitest";
import { getWorkspaceHref } from "./navigation";
import type { Workspace } from "@/types/database";

const baseWorkspace: Workspace = {
  id: "1",
  user_id: "u1",
  slug: "my-custom",
  name: "My Custom",
  module_type: "custom",
  icon: "Sparkles",
  accent_color: "#E892AE",
  layout_mode: "grid",
  sort_order: 1,
  is_visible: true,
  custom_categories: [],
  custom_fields: [],
  dashboard_config: {},
  created_at: "",
  updated_at: "",
};

describe("Workspace route resolution", () => {
  it("routes built-in module types to dedicated pages and custom workspaces to slug routes", () => {
    expect(getWorkspaceHref({ ...baseWorkspace, module_type: "phd", slug: "phd-research" })).toBe(
      "/phd"
    );
    expect(
      getWorkspaceHref({ ...baseWorkspace, module_type: "finance", slug: "finance" })
    ).toBe("/finance");
    expect(
      getWorkspaceHref({ ...baseWorkspace, module_type: "content", slug: "content-creation" })
    ).toBe("/content");
    expect(getWorkspaceHref({ ...baseWorkspace, module_type: "custom", slug: "conferences" })).toBe(
      "/workspaces/conferences"
    );
  });
});
