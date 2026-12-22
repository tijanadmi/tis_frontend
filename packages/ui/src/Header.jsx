import styled from "styled-components";
import HeaderMenu from "./HeaderMenu";
import UserAvatar from "@tis/auth/UserAvatar";


const StyledHeader = styled.header`
  background-color: var(--color-grey-100);
  padding: 1.2rem 4.8rem;
  border-bottom: 1px solid var(--color-grey-100);

  display: flex;
  gap: 2.4rem;
  align-items: center;
  justify-content: flex-end;
`;

function Header({ toggleSidebar, onLogout, confirmedUser }) {
  return (
    <StyledHeader>
      
      <UserAvatar confirmedUser={confirmedUser} />
      <HeaderMenu onLogout={onLogout} />
    </StyledHeader>
  );
}

export default Header;
