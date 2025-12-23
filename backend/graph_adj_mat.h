#ifndef GRAPH_ADJ_MAT_H
#define GRAPH_ADJ_MAT_H

#include <stdbool.h>

typedef struct mygraph graph;

graph *create_graph(int numnodes);
void destroy_graph(graph *g);

bool add_edge(graph *g, unsigned int from_node, unsigned int to_node, int weight);
int get_edge(graph *g, unsigned int from_node, unsigned int to_node);

void print_graph(graph *g);

void dijkstra(graph *g, int source, int dest);

#endif
