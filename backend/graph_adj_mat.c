#include <stdio.h>
#include <stdlib.h>
#include <limits.h>
#include <assert.h>
#include "graph_adj_mat.h"

struct mygraph {
    int numnodes;
    int **edges;  // store weights (0 = no edge)
};

graph *create_graph(int numnnodes)
{
    graph *g = malloc(sizeof(*g));
    if (!g) return NULL;

    g->numnodes = numnnodes;

    // allocate matrix
    g->edges = calloc(g->numnodes, sizeof(int*));
    if (!g->edges) {
        free(g);
        return NULL;
    }

    for (int i = 0; i < g->numnodes; i++) {
        g->edges[i] = calloc(g->numnodes, sizeof(int)); // Initialize to 0 (no edge)
        if (!g->edges[i]) {
            destroy_graph(g);
            return NULL;
        }
    }
    return g;
}

void destroy_graph(graph *g)
{
    if (!g) return;

    for (int i = 0; i < g->numnodes; i++) {
        free(g->edges[i]);
    }
    free(g->edges);
    free(g);
}

// bool add_edge(graph *g, unsigned int from_node, unsigned int to_node, int weight)
// {
//     assert(g != NULL);
//     assert(from_node < g->numnodes);
//     assert(to_node < g->numnodes);

//     g->edges[from_node][to_node] = weight;
//     return true;
// }

bool add_edge(graph *g, unsigned int from_node, unsigned int to_node, int weight)
{
    assert(g != NULL);
    assert(from_node < g->numnodes);
    assert(to_node < g->numnodes);

    g->edges[from_node][to_node] = weight;
    g->edges[to_node][from_node] = weight;   // <-- make graph undirected

    return true;
}


int get_edge(graph *g, unsigned int from_node, unsigned int to_node)
{
    assert(g != NULL);
    assert(from_node < g->numnodes);
    assert(to_node < g->numnodes);

    return g->edges[from_node][to_node]; // 0 means no edge
}

void print_graph(graph *g)
{
    printf("digraph G {\n");
    for (int i = 0; i < g->numnodes; i++) {
        for (int j = 0; j < g->numnodes; j++) {
            if (g->edges[i][j] > 0)
                printf("  %d -> %d [label=%d];\n", i, j, g->edges[i][j]);
        }
    }
    printf("}\n");
}

void dijkstra(graph *g, int source, int dest)
{
    int n = g->numnodes;
    int dist[n];
    int visited[n];
    int parent[n];

    for (int i = 0; i < n; i++) {
        dist[i] = INT_MAX;
        visited[i] = 0;
        parent[i] = -1;
    }

    dist[source] = 0;

    for (int count = 0; count < n - 1; count++) {
        int min = INT_MAX, u = -1;

        for (int v = 0; v < n; v++)
            if (!visited[v] && dist[v] < min) {
                min = dist[v];
                u = v;
            }

        if (u == -1)
            break;

        visited[u] = 1;

        for (int v = 0; v < n; v++) {
            int w = get_edge(g, u, v);
            if (w > 0 && !visited[v] && dist[u] + w < dist[v]) {
                dist[v] = dist[u] + w;
                parent[v] = u;
            }
        }
    }

    if (dist[dest] == INT_MAX) {
        printf("No path exists.\n");
        return;
    }

    printf("\nShortest Distance: %d\n", dist[dest]);

    printf("Shortest Path: ");
    int path[n], idx = 0;
    int temp = dest;

    while (temp != -1) {
        path[idx++] = temp;
        temp = parent[temp];
    }

    for (int i = idx - 1; i >= 0; i--) {
        printf("%d", path[i]);
        if (i > 0) printf(" -> ");
    }
    printf("\n");

    // Save shortest path to file for Python GUI
    FILE *fp = fopen("shortest_path.txt", "w");
    for (int i = idx - 1; i >= 0; i--) {
        fprintf(fp, "%d ", path[i]);
    }
    fclose(fp);
}

