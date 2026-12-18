export default function InitiativeLayout({ children }: LayoutProps<"/development/initiatives/[id]">) {
  // Pass-through: lets an action refresh every page of one initiative with revalidatePath(path, "layout").
  return children;
}
