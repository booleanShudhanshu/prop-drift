import {
  Project,
  SourceFile,
  Node,
  InterfaceDeclaration,
  TypeAliasDeclaration,
  TypeLiteralNode,
  FunctionDeclaration,
  ArrowFunction,
  FunctionExpression,
  ParameterDeclaration,
} from 'ts-morph';
import { ComponentInfo, PropDefinition } from './types';

/** Uppercase first char = React component naming convention */
function isComponentName(name: string): boolean {
  return /^[A-Z]/.test(name);
}

function propsFromTypeNode(
  typeNode: TypeLiteralNode,
  filePath: string,
): PropDefinition[] {
  return typeNode.getProperties().map((prop) => ({
    name: prop.getName(),
    optional: prop.hasQuestionToken(),
    typeText: prop.getTypeNode()?.getText() ?? 'unknown',
    filePath,
    line: prop.getStartLineNumber(),
  }));
}

function propsFromInterface(
  iface: InterfaceDeclaration,
  filePath: string,
): PropDefinition[] {
  const props: PropDefinition[] = [];
  for (const prop of iface.getProperties()) {
    props.push({
      name: prop.getName(),
      optional: prop.hasQuestionToken(),
      typeText: prop.getTypeNode()?.getText() ?? 'unknown',
      filePath,
      line: prop.getStartLineNumber(),
    });
  }
  // Also walk extended interfaces' members via ts-morph type resolution
  for (const base of iface.getBaseDeclarations()) {
    if (Node.isInterfaceDeclaration(base)) {
      for (const prop of base.getProperties()) {
        if (!props.find((p) => p.name === prop.getName())) {
          props.push({
            name: prop.getName(),
            optional: prop.hasQuestionToken(),
            typeText: prop.getTypeNode()?.getText() ?? 'unknown',
            filePath: base.getSourceFile().getFilePath(),
            line: prop.getStartLineNumber(),
          });
        }
      }
    }
  }
  return props;
}

/** Resolve props from a parameter whose type references a named Props interface/alias */
function resolveNamedProps(
  param: ParameterDeclaration,
  propsInterfaces: Map<string, PropDefinition[]>,
): { props: PropDefinition[]; interfaceName: string } | null {
  const typeNode = param.getTypeNode();
  if (!typeNode) return null;

  const typeName = typeNode.getText().trim();
  // Strip generic suffix: ComponentProps<'button'> → ComponentProps
  const baseName = typeName.replace(/<.*>$/, '');

  const props = propsInterfaces.get(baseName);
  if (props) return { props, interfaceName: baseName };

  // Intersection: PropsA & PropsB
  if (typeName.includes('&')) {
    const parts = typeName.split('&').map((s) => s.trim());
    const merged: PropDefinition[] = [];
    for (const part of parts) {
      const p = propsInterfaces.get(part);
      if (p) merged.push(...p);
    }
    if (merged.length > 0) return { props: merged, interfaceName: typeName };
  }

  return null;
}

/** Extract props from an inline object type parameter: ({ foo }: { foo: string }) */
function resolveInlineProps(
  param: ParameterDeclaration,
  filePath: string,
): PropDefinition[] | null {
  const typeNode = param.getTypeNode();
  if (!typeNode || !Node.isTypeLiteral(typeNode)) return null;
  return propsFromTypeNode(typeNode, filePath);
}

type FuncNode = FunctionDeclaration | ArrowFunction | FunctionExpression;

function getPropsForFunc(
  func: FuncNode,
  propsInterfaces: Map<string, PropDefinition[]>,
  filePath: string,
): { props: PropDefinition[]; interfaceName?: string } | null {
  const params = func.getParameters();
  if (params.length === 0) return null;

  const firstParam = params[0];

  // Named props interface
  const named = resolveNamedProps(firstParam, propsInterfaces);
  if (named) return named;

  // Inline object type
  const inline = resolveInlineProps(firstParam, filePath);
  if (inline && inline.length > 0) return { props: inline };

  return null;
}

export function extractComponents(project: Project): ComponentInfo[] {
  const all: ComponentInfo[] = [];

  for (const sourceFile of project.getSourceFiles()) {
    all.push(...extractFromFile(sourceFile));
  }

  return all;
}

function extractFromFile(sourceFile: SourceFile): ComponentInfo[] {
  const filePath = sourceFile.getFilePath();
  const components: ComponentInfo[] = [];

  // ── Step 1: Build props map from *Props interfaces and type aliases ──────
  const propsInterfaces = new Map<string, PropDefinition[]>();

  for (const iface of sourceFile.getInterfaces()) {
    if (iface.getName().endsWith('Props')) {
      propsInterfaces.set(iface.getName(), propsFromInterface(iface, filePath));
    }
  }

  for (const alias of sourceFile.getTypeAliases()) {
    if (!alias.getName().endsWith('Props')) continue;
    const typeNode = alias.getTypeNode();
    if (typeNode && Node.isTypeLiteral(typeNode)) {
      propsInterfaces.set(
        alias.getName(),
        propsFromTypeNode(typeNode as TypeLiteralNode, filePath),
      );
    }
  }

  // ── Step 2: Named function declarations ───────────────────────────────────
  for (const func of sourceFile.getFunctions()) {
    const name = func.getName();
    if (!name || !isComponentName(name)) continue;

    const result = getPropsForFunc(func, propsInterfaces, filePath);
    if (!result || result.props.length === 0) continue;

    components.push({
      name,
      filePath,
      line: func.getStartLineNumber(),
      props: result.props,
      propsInterfaceName: result.interfaceName,
    });
  }

  // ── Step 3: Variable declarations (const Foo = ...) ───────────────────────
  for (const varStmt of sourceFile.getVariableStatements()) {
    for (const varDecl of varStmt.getDeclarations()) {
      const name = varDecl.getName();
      if (!isComponentName(name)) continue;

      // Already captured by function declarations pass? Skip.
      if (components.find((c) => c.name === name && c.filePath === filePath)) continue;

      // Check React.FC<Props> / FC<Props> type annotation on the variable
      const typeNode = varDecl.getTypeNode();
      if (typeNode) {
        const typeText = typeNode.getText();
        const fcMatch = typeText.match(
          /(?:React\.)?(?:FC|FunctionComponent|VFC|VoidFunctionComponent)<(\w+(?:Props)?)>/,
        );
        if (fcMatch) {
          const propsName = fcMatch[1];
          const props = propsInterfaces.get(propsName);
          if (props && props.length > 0) {
            components.push({
              name,
              filePath,
              line: varDecl.getStartLineNumber(),
              props,
              propsInterfaceName: propsName,
            });
            continue;
          }
        }
      }

      // Check the initializer (arrow / function expression)
      const init = varDecl.getInitializer();
      if (!init) continue;

      let funcNode: ArrowFunction | FunctionExpression | null = null;
      if (Node.isArrowFunction(init)) funcNode = init;
      else if (Node.isFunctionExpression(init)) funcNode = init;

      if (!funcNode) continue;

      const result = getPropsForFunc(funcNode, propsInterfaces, filePath);
      if (!result || result.props.length === 0) continue;

      components.push({
        name,
        filePath,
        line: varDecl.getStartLineNumber(),
        props: result.props,
        propsInterfaceName: result.interfaceName,
      });
    }
  }

  return components;
}
