import { useMDXComponents as getThemeComponents } from "nextra-theme-docs";
import OutdatedScreenshot from "./components/OutdatedScreenshot.jsx";

const themeComponents = getThemeComponents();
const Blockquote = themeComponents.blockquote;

function AgentReply({ children }) {
    return <Blockquote style={{ fontStyle: "normal" }}>{children}</Blockquote>;
}

export function useMDXComponents(components) {
    return {
        ...themeComponents,
        AgentReply,
        OutdatedScreenshot,
        ...components,
    };
}
