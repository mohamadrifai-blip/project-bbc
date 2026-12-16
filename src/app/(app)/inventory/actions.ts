"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/current-user";
import { CAN } from "@/lib/auth/permissions";
import { fail, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const id = (label: string) => z.uuid(`Choose ${label}.`);
const qty = z.preprocess(blank, z.coerce.number({ error: "Enter a quantity." }).positive("The quantity must be more than 0.").nullable());
const text = z.preprocess(blank, z.string().trim().max(2000).nullable());
const read = (f: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, f.get(k)]));

function done(message: string, assetId?: string): ActionResult {
  revalidatePath("/inventory");
  revalidatePath("/inventory/movements");
  revalidatePath("/assets");
  if (assetId) revalidatePath(`/assets/${assetId}`);
  revalidatePath("/");
  return { ok: true, message };
}

const reserveSchema = z.object({ product_id: id("a product"), location_id: id("a location"), project_id: id("a project"), quantity: qty, notes: text });

export async function reserveStock(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.reserveStock);
  const p = reserveSchema.safeParse(read(formData, Object.keys(reserveSchema.shape)));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Check the form.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("reserve_stock", {
    p_product_id: p.data.product_id, p_location_id: p.data.location_id, p_project_id: p.data.project_id,
    p_quantity: p.data.quantity as number, p_notes: p.data.notes as string,
  });
  return error ? fail(error) : done("Reserved.");
}

export async function releaseReservation(reservationId: string): Promise<ActionResult> {
  await requireRole(CAN.reserveStock);
  const supabase = await createClient();
  const { error } = await supabase.rpc("release_reservation", { p_id: reservationId });
  return error ? fail(error) : done("Released.");
}

const moveSchema = z.object({
  product_id: id("a product"),
  location_id: id("a location"),
  project_id: z.preprocess(blank, z.uuid().nullable()),
  to_location_id: z.preprocess(blank, z.uuid().nullable()),
  quantity: qty,
  pic_name: text,
  notes: text,
});

/** Bulk stock: issue, return or transfer. Serial units move one by one from the asset page. */
export async function moveStock(kind: "issue" | "return" | "transfer", _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.moveStock);
  const p = moveSchema.safeParse(read(formData, Object.keys(moveSchema.shape)));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Check the form.");
  const d = p.data;
  if (kind !== "transfer" && !d.project_id) return fail("Choose a project.");
  if (kind === "transfer" && !d.to_location_id) return fail("Choose the destination.");
  const supabase = await createClient();
  const { error } =
    kind === "issue"
      ? await supabase.rpc("issue_stock", {
          p_product_id: d.product_id, p_location_id: d.location_id, p_project_id: d.project_id!, p_quantity: d.quantity as number,
          p_pic_name: d.pic_name as string, p_asset_ids: [], p_notes: d.notes as string,
        })
      : kind === "return"
        ? await supabase.rpc("return_stock", {
            p_product_id: d.product_id, p_location_id: d.location_id, p_project_id: d.project_id!, p_quantity: d.quantity as number,
            p_asset_ids: [], p_notes: d.notes as string,
          })
        : await supabase.rpc("transfer_stock", {
            p_product_id: d.product_id, p_from_location_id: d.location_id, p_to_location_id: d.to_location_id!, p_quantity: d.quantity as number,
            p_asset_ids: [], p_notes: d.notes as string,
          });
  return error ? fail(error) : done({ issue: "Issued.", return: "Returned.", transfer: "Transferred." }[kind]);
}

const adjustSchema = z.object({
  product_id: id("a product"),
  location_id: id("a location"),
  direction: z.enum(["in", "out"], { error: "Choose in or out." }),
  quantity: qty,
  reason_category: z.enum(["count_correction", "damage", "loss", "other"], { error: "Choose a reason category." }),
  reason: z.string().trim().min(1, "Give a reason.").max(1000),
  serials: text,
});

/** Count corrections, damage and loss. Serial units found are entered by serial; serial units lost are retired from the asset page. */
export async function adjustStock(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.moveStock);
  const p = adjustSchema.safeParse(read(formData, Object.keys(adjustSchema.shape)));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Check the form.");
  const d = p.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("adjust_stock", {
    p_product_id: d.product_id, p_location_id: d.location_id, p_direction: d.direction, p_quantity: d.quantity as number,
    p_reason_category: d.reason_category, p_reason: d.reason, p_asset_ids: [],
    p_serials: (d.serials ?? "").split(/[\n,;\t]+/).map((s) => s.trim()).filter(Boolean),
  });
  if (error) return fail(error.code === "23505" ? (error.message ?? "A serial number is already registered.") : error);
  return done("Adjusted.");
}

const assetMoveSchema = z.object({
  project_id: z.preprocess(blank, z.uuid().nullable()),
  location_id: z.preprocess(blank, z.uuid().nullable()),
  pic_name: text,
  reason_category: z.preprocess(blank, z.enum(["count_correction", "damage", "loss", "other"]).nullable()),
  reason: text,
  notes: text,
});

/** One serial unit: issue to a project, return from it, transfer, or write off (retire). */
export async function moveAsset(assetId: string, kind: "issue" | "return" | "transfer" | "retire", _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.moveStock);
  const p = assetMoveSchema.safeParse(read(formData, Object.keys(assetMoveSchema.shape)));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Check the form.");
  const d = p.data;
  const supabase = await createClient();
  const { data: a } = await supabase.from("assets").select("product_id, location_id, project_id").eq("id", assetId).single();
  if (!a) return fail("The asset no longer exists.");
  const ids = [assetId];
  let result;
  if (kind === "issue") {
    if (!d.project_id) return fail("Choose a project.");
    result = await supabase.rpc("issue_stock", {
      p_product_id: a.product_id, p_location_id: a.location_id!, p_project_id: d.project_id, p_quantity: 1,
      p_pic_name: d.pic_name as string, p_asset_ids: ids, p_notes: d.notes as string,
    });
  } else if (kind === "return") {
    if (!d.location_id) return fail("Choose the location it returns to.");
    result = await supabase.rpc("return_stock", {
      p_product_id: a.product_id, p_location_id: d.location_id, p_project_id: a.project_id!, p_quantity: 1, p_asset_ids: ids, p_notes: d.notes as string,
    });
  } else if (kind === "transfer") {
    if (!d.location_id) return fail("Choose the destination.");
    result = await supabase.rpc("transfer_stock", {
      p_product_id: a.product_id, p_from_location_id: a.location_id!, p_to_location_id: d.location_id, p_quantity: 1, p_asset_ids: ids, p_notes: d.notes as string,
    });
  } else {
    if (!d.reason_category || !d.reason) return fail("Give a reason and a category.");
    result = await supabase.rpc("adjust_stock", {
      p_product_id: a.product_id, p_location_id: a.location_id!, p_direction: "out", p_quantity: 1,
      p_reason_category: d.reason_category, p_reason: d.reason, p_asset_ids: ids, p_serials: [],
    });
  }
  if (result.error) return fail(result.error);
  return done({ issue: "Issued.", return: "Returned.", transfer: "Transferred.", retire: "Written off." }[kind], assetId);
}

const assetSchema = z.object({
  asset_tag: text,
  ownership: z.enum(["company", "client_project"]),
  status: z.enum(["in_stock", "allocated", "in_repair"]),
  project_id: z.preprocess(blank, z.uuid().nullable()),
  condition: text,
  notes: text,
});

export async function updateAsset(assetId: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireRole(CAN.editAssets);
  const p = assetSchema.safeParse(read(formData, Object.keys(assetSchema.shape)));
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Check the form.");
  const d = { ...p.data, project_id: p.data.status === "in_stock" ? null : p.data.project_id };
  if (d.status === "allocated" && !d.project_id) return fail("Choose the project it is allocated to.");
  const supabase = await createClient();
  const { error } = await supabase.from("assets").update(d).eq("id", assetId);
  if (error) return fail(error.code === "23505" ? "That asset tag is already used." : error);
  return done("Saved.", assetId);
}
