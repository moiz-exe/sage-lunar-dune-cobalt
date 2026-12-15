import { createFileRoute } from "@tanstack/react-router";
import { EndlessRunner } from "@/components/EndlessRunner";
import "@fontsource/lilita-one/400.css";
import "@fontsource/nunito/700.css";
import "@fontsource/nunito/800.css";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return <EndlessRunner />;
}
