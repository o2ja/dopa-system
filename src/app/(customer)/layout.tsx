/** Every storefront page gets the storefront palette and type (see .store in globals.css). */
export default function StoreLayout({ children }: LayoutProps<"/">) {
  return <div className="store flex flex-1 flex-col">{children}</div>;
}
