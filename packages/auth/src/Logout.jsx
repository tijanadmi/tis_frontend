import { HiArrowRightOnRectangle } from "react-icons/hi2";
import ButtonIcon from "@tis/ui/ButtonIcon";
import { useLogout } from "./useLogout";
import SpinnerMini from "@tis/ui/SpinnerMini";

function Logout({ onLogout }) {
  const { logout, isLoading } = useLogout();

  return (
    <ButtonIcon disabled={isLoading} aria-label={onLogout ? "Одјави се" : undefined} onClick={onLogout ?? logout}>
      {!isLoading ? <HiArrowRightOnRectangle /> : <SpinnerMini />}
    </ButtonIcon>
  );
}

export default Logout;
