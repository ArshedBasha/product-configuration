import { Link, useLocation } from "@remix-run/react";
import { Card } from "@shopify/polaris";

export function NavigationBar() {
  const location = useLocation();

  const navItems = [
    { label: "Dashboard", path: "/app", icon: "🏠" },
    { label: "Your Options", path: "/app/options", icon: "⚙️" },
    { label: "Your Products", path: "/app/products", icon: "📦" },
  ];

  return (
    <Card>
      <div style={{ 
        display: "flex", 
        gap: "0.5rem", 
        padding: "1rem",
        borderBottom: "1px solid #e1e3e5",
        marginBottom: "0"
      }}>
        {navItems.map((item) => {
          const isActive = location.pathname === item.path || 
            (item.path !== "/app" && location.pathname.startsWith(item.path));
          
          return (
            <Link
              key={item.path}
              to={item.path}
              style={{
                textDecoration: "none",
                padding: "0.75rem 1rem",
                borderRadius: "6px",
                backgroundColor: isActive ? "#f0f8ff" : "transparent",
                color: isActive ? "#008060" : "#6d7175",
                fontWeight: isActive ? "600" : "400",
                border: isActive ? "1px solid #008060" : "1px solid transparent",
                transition: "all 0.2s ease",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem"
              }}
            >
              <span>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </div>
    </Card>
  );
}