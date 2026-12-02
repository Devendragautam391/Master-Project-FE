import { createContext } from 'react';
const UserContext = createContext({ user: null, setUser: (_user) => {} });
export default UserContext;
