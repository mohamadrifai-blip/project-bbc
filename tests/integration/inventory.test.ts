import { beforeAll, describe, expect, it } from "vitest";
import { isLocal, serviceClient, signedIn } from "./local";

describe.skipIf(!isLocal)("inventory (local Supabase)", () => {
  const suffix = Date.now().toString(36).toUpperCase();
  let productId = "";
  let locationId = "";
  let projectId = "";

  beforeAll(async () => {
    // Setup as the local service role: a bulk product with 10 units counted in at a new location.
    const admin = serviceClient();
    const [{ data: unit }, { data: category }] = await Promise.all([
      admin.from("units").select("id").eq("code", "pcs").single(),
      admin.from("categories").select("id").eq("name", "Hardware").single(),
    ]);
    const { data: product, error: pErr } = await admin
      .from("products")
      .insert({ name: `Integration cable ${suffix}`, category_id: category!.id, unit_id: unit!.id, tracking_type: "bulk" })
      .select("id")
      .single();
    if (pErr) throw pErr;
    const { data: location, error: lErr } = await admin
      .from("inventory_locations")
      .insert({ code: `IT-${suffix}`.slice(0, 20), name: `Integration shelf ${suffix}` })
      .select("id")
      .single();
    if (lErr) throw lErr;
    const { data: project, error: prErr } = await admin
      .from("projects")
      .insert({ project_code: `IT-${suffix}`, name: `Integration project ${suffix}` })
      .select("id")
      .single();
    if (prErr) throw prErr;
    productId = product.id;
    locationId = location.id;
    projectId = project.id;

    const warehouse = await signedIn("warehouse");
    const { error } = await warehouse.rpc("adjust_stock", {
      p_product_id: productId, p_location_id: locationId, p_direction: "in", p_quantity: 10,
      p_reason_category: "count_correction", p_reason: "Opening count", p_asset_ids: [], p_serials: [],
    });
    if (error) throw error;
  });

  it("lets only one of two simultaneous issues through when together they would take stock below zero", async () => {
    const warehouse = await signedIn("warehouse");
    const issue = () =>
      warehouse.rpc("issue_stock", {
        p_product_id: productId, p_location_id: locationId, p_project_id: projectId, p_quantity: 6,
        p_pic_name: "Integration PIC", p_asset_ids: [], p_notes: null as unknown as string,
      });
    const results = await Promise.all([issue(), issue()]);
    expect(results.filter((r) => !r.error)).toHaveLength(1);
    expect(results.find((r) => r.error)?.error?.message).toMatch(/Only 4 is available/);
    const { data } = await warehouse
      .from("stock_on_hand")
      .select("on_hand, available")
      .eq("product_id", productId)
      .eq("location_id", locationId)
      .single();
    expect(data).toEqual({ on_hand: 4, available: 4 });
  });
});
