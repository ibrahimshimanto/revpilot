import { Link } from 'react-router-dom';

const Message = ({ title, text }: { title: string; text: string }) => (
  <div className="surface"><div className="page"><h1>{title}</h1><p className="sub">{text}</p><div><Link className="btn" to="/">Go to Home</Link></div></div></div>
);
export const NotFound = () => <Message title="Page not found" text="The link may be old, or you may not have access to this project. Ask its project manager if you need it." />;
export const NoAccess = ({ what }: { what: string }) => <Message title="You don't have access to this page" text={`Your role doesn't let you ${what}. If you need it, ask an Admin or the Owner to change your role in Settings.`} />;
