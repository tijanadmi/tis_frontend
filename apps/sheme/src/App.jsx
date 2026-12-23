import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute from "@tis/ui/ProtectedRoute";
import WorkspaceLayout from "@tis/ui/WorkspaceLayout";
import JSDSSheme from "./pages/JSDSSheme";
import { MdSchema } from "react-icons/md";
const navigation = [{ to: "/", label: "Шеме", icon: <MdSchema />, end: true }];

function ShemeIndexRedirect() {
  const { search, hash } = useLocation();
  return <Navigate replace to={{ pathname: "/", search, hash }} />;
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route element={<ProtectedRoute><WorkspaceLayout navigation={navigation} /></ProtectedRoute>}>
          <Route index element={<JSDSSheme />} />
        </Route>
        <Route path="*" element={<ShemeIndexRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}
