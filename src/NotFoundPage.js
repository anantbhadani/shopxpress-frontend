import { Link } from "react-router-dom";

const NotFoundPage = () => {
  return (
    <div className="page-shell" style={{ display: "grid", placeItems: "center", padding: "48px 20px" }}>
      <div className="sx-card sx-card--pad" style={{ maxWidth: 480, width: "100%", textAlign: "center", padding: "48px 28px" }}>
        <p
          style={{
            margin: "0 0 8px",
            fontFamily: "Manrope, sans-serif",
            fontSize: 64,
            fontWeight: 800,
            lineHeight: 1,
            letterSpacing: -3,
            color: "#ff633e",
          }}
        >
          404
        </p>
        <h1 style={{ fontFamily: "Manrope, sans-serif", fontSize: 24, fontWeight: 800, margin: "0 0 10px" }}>
          Oops! Page Not Found
        </h1>
        <p style={{ color: "#6c635c", fontSize: 14, lineHeight: 1.6, margin: "0 0 24px" }}>
          The page you are looking for might have been removed or is temporarily unavailable.
        </p>
        <Link to="/" className="sx-pill-btn sx-pill-btn--accent">
          Go Back Home
        </Link>
      </div>
    </div>
  );
};

export default NotFoundPage;
