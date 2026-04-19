import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import Editor from "@/pages/Editor";

function App() {
  return (
    <div className="App">
      <div className="grain" aria-hidden="true" />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Editor />} />
        </Routes>
      </BrowserRouter>
      <Toaster
        position="top-center"
        theme="dark"
        toastOptions={{
          style: {
            background: "hsl(240 10% 11%)",
            border: "1px solid hsl(240 5% 15%)",
            color: "#fff",
            fontFamily: "Chivo, sans-serif",
          },
        }}
      />
    </div>
  );
}

export default App;
