import { BrowserRouter, Routes, Route } from "react-router-dom";
import "@/App.css";
import Booth from "@/pages/Booth";
import Wall from "@/pages/Wall";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Booth />} />
          <Route path="/wall" element={<Wall />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
