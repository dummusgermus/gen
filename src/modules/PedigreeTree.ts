import type { Person } from '../types/pedigree';
import { PersonNode } from './PersonNode';
import { PedigreeEdges } from './PedigreeEdges';

export interface TreeNodeOptions {
    people: Person[];
    rootPersonId: string;
    generations?: number;
    selectedPersonId?: string;
    expandedNodes?: Set<string>;
    onNodeRef?: (id: string, element: HTMLDivElement) => void;
    onNodeExpand?: (nodeId: string) => void;
    isSecondaryTree?: boolean;
    level?: number;
    getScale?: () => number;
}

export class TreeNode {
    private element: HTMLDivElement;
    private nodeElement!: HTMLDivElement;
    private personNode!: PersonNode;
    private childrenContainer: HTMLDivElement | null = null;
    private expandedTree: HTMLDivElement | null = null;
    private childTreeNodes: TreeNode[] = [];
    private expandedChildTreeNodes: TreeNode[] = [];
    private edgesContainer: HTMLDivElement | null = null;
    private options: TreeNodeOptions;
    private onNodeRef?: (id: string, element: HTMLDivElement) => void;

    constructor(options: TreeNodeOptions, onNodeRef?: (id: string, element: HTMLDivElement) => void) {
        this.options = { ...options, level: options.level || 0 };
        this.onNodeRef = onNodeRef;
        this.element = document.createElement('div');
        this.element.className = 'pedigree-tree';

        this.render();
    }

    private findPerson(id: string): Person | undefined {
        return this.options.people.find(p => p.id === id);
    }

    private getParents(person: Person) {
        // Parent relationships are determined mathematically:
        // In this pedigree structure, person n's parents are n*2 (father) and n*2+1 (mother)
        // This is the inverse: if we're looking at person n, their parents are person n*2 and person n*2+1
        const personId = parseInt(person.id);
        
        // Calculate parent IDs: n*2 for father, n*2+1 for mother
        const fatherId = String(personId * 2);
        const motherId = String(personId * 2 + 1);
        
        const father = this.findPerson(fatherId);
        const mother = this.findPerson(motherId);
        
        return { father: father || null, mother: mother || null };
    }

    private render() {
        const rootPerson = this.findPerson(this.options.rootPersonId);
        if (!rootPerson) return;

        const parents = this.getParents(rootPerson);
        const hasParents = parents.father || parents.mother;
        const isExpanded = this.options.expandedNodes?.has(rootPerson.id) || false;
        const showExpandButton = this.options.generations === 1 && hasParents;

        // Node container
        this.nodeElement = document.createElement('div');
        this.nodeElement.className = 'tree-node';
        
        this.personNode = new PersonNode(rootPerson, this.options.selectedPersonId === rootPerson.id);
        this.nodeElement.appendChild(this.personNode.getElement());

        // Register node reference
        if (this.onNodeRef) {
            // PersonNode returns an anchor element, but we need a div for positioning
            // We'll use the parent container instead
            this.onNodeRef(rootPerson.id, this.nodeElement);
        }

        // Expand button
        if (showExpandButton) {
            const expandButton = document.createElement('button');
            expandButton.className = 'expand-button';
            expandButton.setAttribute('aria-label', isExpanded ? 'Collapse tree' : 'Expand tree');
            expandButton.innerHTML = isExpanded
                ? `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                     <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4" />
                   </svg>`
                : `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                     <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
                   </svg>`;
            expandButton.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.options.onNodeExpand?.(rootPerson.id);
            });
            this.nodeElement.appendChild(expandButton);
        }

        this.element.appendChild(this.nodeElement);

        // Children (if generations > 1)
        if (this.options.generations && this.options.generations > 1) {
            this.childrenContainer = document.createElement('div');
            this.childrenContainer.className = 'tree-children';
            this.childTreeNodes = [];

            if (parents.father) {
                const fatherNode = new TreeNode(
                    {
                        ...this.options,
                        rootPersonId: parents.father.id,
                        generations: this.options.generations - 1,
                        level: this.options.level! + 1
                    },
                    this.onNodeRef
                );
                this.childTreeNodes.push(fatherNode);
                this.childrenContainer.appendChild(fatherNode.getElement());
            }

            if (parents.mother) {
                const motherNode = new TreeNode(
                    {
                        ...this.options,
                        rootPersonId: parents.mother.id,
                        generations: this.options.generations - 1,
                        level: this.options.level! + 1
                    },
                    this.onNodeRef
                );
                this.childTreeNodes.push(motherNode);
                this.childrenContainer.appendChild(motherNode.getElement());
            }

            if (this.childrenContainer.children.length > 0) {
                this.element.appendChild(this.childrenContainer);
                // Draw edges after children are added to DOM
                this.drawEdges();
            }
        }

        // Expanded tree (when node is expanded)
        if (isExpanded && hasParents) {
            this.expandedTree = document.createElement('div');
            this.expandedTree.className = 'expanded-tree';

            // Match React structure: flex flex-col gap-8 wrapper
            const expandedWrapper = document.createElement('div');
            expandedWrapper.style.display = 'flex';
            expandedWrapper.style.flexDirection = 'column';
            expandedWrapper.style.gap = '32px';

            this.expandedChildTreeNodes = [];
            
            // Show 4 generations in expanded tree: parent (gen 1), grandparent (gen 2), great-grandparent (gen 3), great-great-grandparent (gen 4 with expand button)
            if (parents.father) {
                const fatherWrapper = document.createElement('div');
                const fatherNode = new TreeNode(
                    {
                        ...this.options,
                        rootPersonId: parents.father.id,
                        generations: 3,
                        expandedNodes: this.options.expandedNodes,
                        isSecondaryTree: true,
                        level: 0
                    },
                    this.onNodeRef
                );
                this.expandedChildTreeNodes.push(fatherNode);
                fatherWrapper.appendChild(fatherNode.getElement());
                expandedWrapper.appendChild(fatherWrapper);
            }

            if (parents.mother) {
                const motherWrapper = document.createElement('div');
                const motherNode = new TreeNode(
                    {
                        ...this.options,
                        rootPersonId: parents.mother.id,
                        generations: 3,
                        expandedNodes: this.options.expandedNodes,
                        isSecondaryTree: true,
                        level: 0
                    },
                    this.onNodeRef
                );
                this.expandedChildTreeNodes.push(motherNode);
                motherWrapper.appendChild(motherNode.getElement());
                expandedWrapper.appendChild(motherWrapper);
            }

            this.expandedTree.appendChild(expandedWrapper);
            this.element.appendChild(this.expandedTree);
            // Draw edges for expanded tree after it's added to DOM and children are rendered
            requestAnimationFrame(() => {
                // Wait a bit more for all nested children to render
                setTimeout(() => {
                    this.drawExpandedEdges();
                    // Also draw edges for children within the expanded tree (nested edges)
                    this.expandedChildTreeNodes.forEach(childTreeNode => {
                        // Force edges to be drawn for nested children
                        const childElement = childTreeNode.getElement();
                        const hasChildren = childElement.querySelector('.tree-children');
                        if (hasChildren) {
                            // Use a type assertion to access private method for nested edges
                            (childTreeNode as any).drawEdges?.();
                        }
                    });
                }, 0);
            });
        }
    }

    private drawEdges() {
        if (!this.childrenContainer || this.childTreeNodes.length === 0) return;

        // Wait for layout to calculate positions
        requestAnimationFrame(() => {
            // Remove existing edges
            if (this.edgesContainer) {
                this.edgesContainer.remove();
            }

            this.edgesContainer = document.createElement('div');
            this.edgesContainer.style.position = 'absolute';
            this.edgesContainer.style.pointerEvents = 'none';
            this.edgesContainer.style.top = '0';
            this.edgesContainer.style.left = '0';
            this.edgesContainer.style.width = '100%';
            this.edgesContainer.style.height = '100%';

            // Use getBoundingClientRect for accurate position calculation
            // Account for current scale since getBoundingClientRect returns transformed coordinates
            const scale = this.options.getScale?.() || 1;
            const containerRect = this.element.getBoundingClientRect();
            const childNodeRect = this.nodeElement.getBoundingClientRect();
            // Convert from viewport coordinates to container-relative coordinates accounting for scale
            const childCenterY = (childNodeRect.top - containerRect.top) / scale + (childNodeRect.height / scale) / 2;
            const childRightX = (childNodeRect.right - containerRect.left) / scale;

            this.childTreeNodes.forEach((childTreeNode) => {
                const childElement = childTreeNode.getElement();
                const personNode = childElement.querySelector('.person-node') as HTMLElement;
                if (!personNode) return;

                const personNodeRect = personNode.getBoundingClientRect();
                // Convert from viewport coordinates to container-relative coordinates accounting for scale
                const parentLeftX = (personNodeRect.left - containerRect.left) / scale;
                const parentCenterY = (personNodeRect.top - containerRect.top) / scale + (personNodeRect.height / scale) / 2;

                // Create edge from child to parent (using left edge of parent, not center)
                const edge = new PedigreeEdges(
                    childRightX,
                    childCenterY,
                    parentLeftX,
                    parentCenterY
                );
                
                this.edgesContainer!.appendChild(edge.getElement());
            });

            if (this.edgesContainer.children.length > 0) {
                this.element.appendChild(this.edgesContainer);
            }
        });
    }

    private drawExpandedEdges() {
        if (!this.expandedTree || this.expandedChildTreeNodes.length === 0) return;

        requestAnimationFrame(() => {
            if (!this.expandedTree) return;
            
            // Remove existing expanded edges container from main element
            const existingExpandedEdges = this.element.querySelector('.expanded-edges-container-main');
            if (existingExpandedEdges) {
                existingExpandedEdges.remove();
            }

            // Create edges container at the main element level (not inside expanded tree)
            // This allows edges to span from the expanded node (outside expanded tree) to parent nodes (inside expanded tree)
            const expandedEdgesContainer = document.createElement('div');
            expandedEdgesContainer.className = 'expanded-edges-container-main';
            expandedEdgesContainer.style.position = 'absolute';
            expandedEdgesContainer.style.pointerEvents = 'none';
            expandedEdgesContainer.style.top = '0';
            expandedEdgesContainer.style.left = '0';
            expandedEdgesContainer.style.width = '100%';
            expandedEdgesContainer.style.height = '100%';

            // Use getBoundingClientRect for accurate position calculation
            // Account for current scale since getBoundingClientRect returns transformed coordinates
            const scale = this.options.getScale?.() || 1;
            const mainElementRect = this.element.getBoundingClientRect();
            const childNodeRect = this.nodeElement.getBoundingClientRect();
            // Convert from viewport coordinates to container-relative coordinates accounting for scale
            const childRightX = (childNodeRect.right - mainElementRect.left) / scale;
            const childCenterY = (childNodeRect.top - mainElementRect.top) / scale + (childNodeRect.height / scale) / 2;

            this.expandedChildTreeNodes.forEach((childTreeNode) => {
                const childElement = childTreeNode.getElement();
                if (!childElement) return;
                
                // Find the person node - it should be in .tree-node > .person-node
                const treeNode = childElement.querySelector('.tree-node') as HTMLElement;
                if (!treeNode) return;
                const personNode = treeNode.querySelector('.person-node') as HTMLElement;
                if (!personNode) return;

                const personNodeRect = personNode.getBoundingClientRect();
                // Convert from viewport coordinates to container-relative coordinates accounting for scale
                const parentLeftX = (personNodeRect.left - mainElementRect.left) / scale;
                const parentCenterY = (personNodeRect.top - mainElementRect.top) / scale + (personNodeRect.height / scale) / 2;

                // Create edge from expanded node to its parent
                const edge = new PedigreeEdges(
                    childRightX,
                    childCenterY,
                    parentLeftX,
                    parentCenterY
                );
                
                expandedEdgesContainer.appendChild(edge.getElement());
            });

            if (expandedEdgesContainer.children.length > 0) {
                this.element.appendChild(expandedEdgesContainer);
            }
        });
    }

    public update(selectedPersonId?: string, expandedNodes?: Set<string>) {
        const rootPerson = this.findPerson(this.options.rootPersonId);
        if (!rootPerson) return;

        this.options.selectedPersonId = selectedPersonId;
        this.options.expandedNodes = expandedNodes;

        this.personNode.update(rootPerson, selectedPersonId === rootPerson.id);

        const isExpanded = expandedNodes?.has(rootPerson.id) || false;
        const parents = this.getParents(rootPerson);
        const hasParents = parents.father || parents.mother;

        // Update expand button icon if it exists
        const expandButton = this.nodeElement.querySelector('.expand-button') as HTMLButtonElement;
        if (expandButton) {
            expandButton.setAttribute('aria-label', isExpanded ? 'Collapse tree' : 'Expand tree');
            expandButton.innerHTML = isExpanded
                ? `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                     <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4" />
                   </svg>`
                : `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                     <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
                   </svg>`;
        }

        // Recursively update child nodes
        this.childTreeNodes.forEach(childNode => {
            childNode.update(selectedPersonId, expandedNodes);
        });
        
        // Recursively update expanded child nodes
        this.expandedChildTreeNodes.forEach(childNode => {
            childNode.update(selectedPersonId, expandedNodes);
        });

        // Redraw edges after update
        if (this.childrenContainer && this.childTreeNodes.length > 0) {
            this.drawEdges();
        }

        // Remove expanded edges if tree is collapsed
        if (!isExpanded) {
            const existingExpandedEdges = this.element.querySelector('.expanded-edges-container-main');
            if (existingExpandedEdges) {
                existingExpandedEdges.remove();
            }
        }

        // Remove expanded tree if it exists
        if (this.expandedTree) {
            this.expandedTree.remove();
            this.expandedTree = null;
            this.expandedChildTreeNodes = [];
        }

        // Re-render expanded tree if needed
        if (isExpanded && hasParents && !this.options.isSecondaryTree) {
            this.expandedTree = document.createElement('div');
            this.expandedTree.className = 'expanded-tree';

            // Match React structure: flex flex-col gap-8 wrapper
            const expandedWrapper = document.createElement('div');
            expandedWrapper.style.display = 'flex';
            expandedWrapper.style.flexDirection = 'column';
            expandedWrapper.style.gap = '32px';

            this.expandedChildTreeNodes = [];
            
            // Show 4 generations in expanded tree: parent (gen 1), grandparent (gen 2), great-grandparent (gen 3), great-great-grandparent (gen 4 with expand button)
            if (parents.father) {
                const fatherWrapper = document.createElement('div');
                const fatherNode = new TreeNode(
                    {
                        ...this.options,
                        rootPersonId: parents.father.id,
                        generations: 3,
                        expandedNodes: this.options.expandedNodes,
                        isSecondaryTree: true,
                        level: 0
                    },
                    this.onNodeRef
                );
                this.expandedChildTreeNodes.push(fatherNode);
                fatherWrapper.appendChild(fatherNode.getElement());
                expandedWrapper.appendChild(fatherWrapper);
            }

            if (parents.mother) {
                const motherWrapper = document.createElement('div');
                const motherNode = new TreeNode(
                    {
                        ...this.options,
                        rootPersonId: parents.mother.id,
                        generations: 3,
                        expandedNodes: this.options.expandedNodes,
                        isSecondaryTree: true,
                        level: 0
                    },
                    this.onNodeRef
                );
                this.expandedChildTreeNodes.push(motherNode);
                motherWrapper.appendChild(motherNode.getElement());
                expandedWrapper.appendChild(motherWrapper);
            }

            this.expandedTree.appendChild(expandedWrapper);
            this.element.appendChild(this.expandedTree);
            
            // Draw edges for expanded tree after it's added to DOM and children are rendered
            if (this.expandedChildTreeNodes.length > 0) {
                requestAnimationFrame(() => {
                    // Wait a bit more for all nested children to render
                    setTimeout(() => {
                        this.drawExpandedEdges();
                        // Also draw edges for children within the expanded tree (nested edges)
                        this.expandedChildTreeNodes.forEach(childTreeNode => {
                            // Recursively redraw edges for all nested children
                            (childTreeNode as any).redrawEdges?.();
                        });
                    }, 10);
                });
            }
        }
    }

    public getElement(): HTMLDivElement {
        return this.element;
    }

    public redrawEdges() {
        // Redraw edges for children
        if (this.childrenContainer && this.childTreeNodes.length > 0) {
            this.drawEdges();
        }
        // Redraw edges for expanded tree
        if (this.expandedTree && this.expandedChildTreeNodes.length > 0) {
            requestAnimationFrame(() => {
                setTimeout(() => this.drawExpandedEdges(), 10);
            });
        }
        // Recursively redraw edges for child nodes
        this.childTreeNodes.forEach(childNode => {
            childNode.redrawEdges();
        });
        this.expandedChildTreeNodes.forEach(childNode => {
            childNode.redrawEdges();
        });
    }
}

export class PedigreeTree {
    private rootNode: TreeNode;
    private nodeRefs = new Map<string, HTMLDivElement>();

    constructor(options: TreeNodeOptions) {
        const onNodeRefCallback = options.onNodeRef;
        this.rootNode = new TreeNode(
            options,
            (id: string, element: HTMLDivElement) => {
                this.nodeRefs.set(id, element);
                onNodeRefCallback?.(id, element);
            }
        );
    }

    public getNodeElement(id: string): HTMLDivElement | null {
        return this.nodeRefs.get(id) || null;
    }

    public update(selectedPersonId?: string, expandedNodes?: Set<string>) {
        this.rootNode.update(selectedPersonId, expandedNodes);
    }

    public getElement(): HTMLDivElement {
        return this.rootNode.getElement();
    }

    public redrawEdges() {
        this.rootNode.redrawEdges();
    }
}

