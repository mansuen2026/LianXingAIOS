import { navigationItems } from "./Navigation";
import { useNavigation } from "./NavigationContext";

export function NavigationMenu() {
  const { currentWorkspace, setWorkspace } = useNavigation();

  return (
    <nav className="navigation-menu" aria-label="Workspace navigation">
      {navigationItems.map(({ workspace, label, available }) => (
        <button
          className={`navigation-item${currentWorkspace === workspace ? " active" : ""}`}
          key={workspace}
          type="button"
          onClick={() => setWorkspace(workspace)}
          aria-current={currentWorkspace === workspace ? "page" : undefined}
        >
          <span>{label}</span>
          {!available && <small>Coming Soon</small>}
        </button>
      ))}
    </nav>
  );
}
