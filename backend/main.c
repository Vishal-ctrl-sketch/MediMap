#include <stdio.h>
#include <stdlib.h>
#include "graph_adj_mat.h"

// Compile this with: gcc main.c graph_adj_mat.c -o dijkstra_solver

int main(int argc, char *argv[]) {
    // We expect arguments in this order:
    // ./dijkstra_solver <num_nodes> <source_node> <dest_node> <weight_0_0> <weight_0_1> ... <weight_N_N>
    
    // 1. Check if we have enough arguments
    // We need at least 4 args (program name + n + src + dest) plus some weights
    if (argc < 4) {
        printf("Error: Not enough arguments.\n");
        printf("Usage: ./dijkstra_solver <num_nodes> <source> <dest> <weights...>\n");
        return 1;
    }

    // 2. Parse the Basic Arguments
    int num_nodes = atoi(argv[1]);
    int source = atoi(argv[2]);
    int dest = atoi(argv[3]);

    // 3. Create the Graph
    graph *g = create_graph(num_nodes);
    if (g == NULL) {
        fprintf(stderr, "Error: Could not create graph.\n");
        return 1;
    }

    // 4. Parse the Flattened Adjacency Matrix from Arguments
    // The weights start at argv[4]
    int arg_index = 4;
    
    // Safety check: ensure we have enough arguments for the whole matrix
    if (argc < 4 + (num_nodes * num_nodes)) {
        // Warning: If we don't have enough, we fill what we can
    }

    for (int i = 0; i < num_nodes; i++) {
        for (int j = 0; j < num_nodes; j++) {
            // Check if we still have arguments left to read
            if (arg_index < argc) {
                int weight = atoi(argv[arg_index]);
                
                // If there is a valid weight (and it's not a self-loop 0)
                if (weight > 0 && i != j) {
                    // Note: Your add_edge function handles the undirected logic internally
                    // so we only need to add it once. To be safe with matrix inputs,
                    // we can just add everything and let the graph struct handle it,
                    // OR only add when i < j to avoid double adding.
                    
                    // Since we are reading a full matrix, we can just add:
                    // (Assuming your add_edge overwrites or handles duplicates gracefully)
                    if (i < j) { 
                        add_edge(g, i, j, weight);
                    }
                }
                arg_index++;
            }
        }
    }

    // 5. Run Dijkstra
    // This function (from your library) prints to console AND writes "shortest_path.txt"
    printf("Calculating path from %d to %d...\n", source, dest);
    dijkstra(g, source, dest);

    // 6. Cleanup and Exit
    destroy_graph(g);
    return 0;
}