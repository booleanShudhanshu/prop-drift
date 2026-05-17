import { Project, Node } from 'ts-morph';
import { JsxUsage } from './types';

/** Collect every JSX call site across the project. */
export function collectJsxUsages(project: Project): Map<string, JsxUsage[]> {
  const usages = new Map<string, JsxUsage[]>();

  for (const sourceFile of project.getSourceFiles()) {
    const filePath = sourceFile.getFilePath();

    sourceFile.forEachDescendant((node) => {
      if (!Node.isJsxOpeningElement(node) && !Node.isJsxSelfClosingElement(node)) return;

      // Skip intrinsic elements (lowercase = HTML tag)
      const tagName = node.getTagNameNode().getText();
      if (!tagName || !/^[A-Z]/.test(tagName)) return;

      const componentName = tagName.split('.').pop() ?? tagName; // Foo.Bar → Bar

      const propsUsed = new Set<string>();
      let hasSpreadProps = false;

      for (const attr of node.getAttributes()) {
        if (Node.isJsxAttribute(attr)) {
          propsUsed.add(attr.getNameNode().getText());
        } else if (Node.isJsxSpreadAttribute(attr)) {
          hasSpreadProps = true;
        }
      }

      // <Foo>children</Foo> passes `children` implicitly — avoid false positives
      if (Node.isJsxOpeningElement(node)) {
        const parent = node.getParent();
        if (Node.isJsxElement(parent)) {
          const hasChildren = parent.getJsxChildren().some((child) => {
            if (Node.isJsxText(child)) return child.getText().trim().length > 0;
            return true;
          });
          if (hasChildren) propsUsed.add('children');
        }
      }

      const entry: JsxUsage = {
        componentName,
        propsUsed,
        hasSpreadProps,
        filePath,
        line: node.getStartLineNumber(),
      };

      if (!usages.has(componentName)) usages.set(componentName, []);
      usages.get(componentName)!.push(entry);
    });
  }

  return usages;
}
