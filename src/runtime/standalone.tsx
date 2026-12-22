import { useState } from "react";
import { createRoot } from "react-dom/client";
import type { Game } from "../editor/model";
import "../studio.css";
import "../playtest.css";
import { Player } from "./Player";

function Standalone({ game }: { game: Game }) {
  const [playing, start] = useState(false);
  return (
    <main
      style={{
        display: "grid",
        minHeight: "100svh",
        placeItems: "center",
        alignContent: "center",
        gap: 20,
      }}
    >
      <h1>{game.name}</h1>
      <button type="button" onClick={() => start(true)}>
        Play game
      </button>
      {playing && <Player game={game} start={game.entry} close={() => start(false)} />}
    </main>
  );
}
const element = document.getElementById("root");
const game = document.getElementById("project")?.textContent;
if (element && game) {
  const project: Game = JSON.parse(game);
  document.title = project.name;
  createRoot(element).render(<Standalone game={project} />);
}
