import { BrowserRouter, Routes, Route } from "react-router-dom";
import CryptoLab from "./CryptoLab";
import TextCryptoLab from "./TextCryptoLab";
import SharePage from "./SharePage";
import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <div>
              <CryptoLab />
              <hr />
              <TextCryptoLab />
            </div>
          }
        />

        <Route
          path="/share/:id"
          element={<SharePage />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;