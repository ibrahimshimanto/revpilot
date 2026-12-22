import { Link } from 'react-router-dom';

const Message = ({ title, text }: { title: string; text: string }) => (
  <div className="surface"><div className="page"><h1>{title}</h1><p className="sub">{text}</p><div><Link className="btn" to="/">Go to Home</Link></div></div></div>
);
export const NotBuilt = ({ name }: { name: string }) => <Message title={name} text="This page is designed in Figma and has not been built yet." />;
export const NotFound = () => <Message title="Page not found" text="The link may be old, or you may not have access to this project." />;
